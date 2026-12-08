// Renders .astro components in Node: Astro's Container API, loaded through a Vite dev server
import { createServer } from 'vite';
import { getViteConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Starts the renderer. Call close() in an after() hook. */
export async function astroRenderer() {
  const config = await getViteConfig({
    root,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [{
      // The fluentCart() integration's config. A test may answer with globalThis.fctTestFetch; else the store cannot be reached
      name: 'test-fluent-cart-config',
      // Before Vite's resolver, which would otherwise answer the kit's #fluent-cart/config from package.json
      enforce: 'pre',
      resolveId: (id) => ((id === 'virtual:fluent-cart/config' || id === '#fluent-cart/config') ? '\0test-config' : undefined),
      load: (id) => (id === '\0test-config' ? "export default { storeUrl: 'https://shop.example.com', storeKey: 'k', fetch: (...args) => (globalThis.fctTestFetch ? globalThis.fctTestFetch(...args) : Promise.reject(new Error('offline'))) };" : undefined),
    }],
  }, { logLevel: 'silent' })({ mode: 'test', command: 'serve' });
  // Its own cache folder: test files run in parallel processes, and on a cold cache their servers raced to
  // write node_modules/.vite/deps (ENOTEMPTY on rename, failing tests in a fresh clone)
  const cacheDir = mkdtempSync(join(tmpdir(), 'fct-test-vite-'));
  let server;
  try {
    server = await createServer({ ...config, configFile: false, cacheDir });
  } catch (error) {
    rmSync(cacheDir, { recursive: true, force: true });
    throw error;
  }
  const { experimental_AstroContainer } = await server.ssrLoadModule('astro/container');
  const container = await experimental_AstroContainer.create();

  return {
    /** HTML of src/components/<name>.astro with these props and slots */
    async render(name, props = {}, slots = {}) {
      const component = await server.ssrLoadModule(`${root}src/components/${name}.astro`);
      return container.renderToString(component.default, { props, slots });
    },
    cacheDir,
    close: async () => {
      await server.close();
      rmSync(cacheDir, { recursive: true, force: true });
    },
  };
}
