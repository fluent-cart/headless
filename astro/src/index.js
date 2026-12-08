const VIRTUAL_ID = 'virtual:fluent-cart/config';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
const CONFIG_IMPORT = '#fluent-cart/config';

/**
 * Astro integration: `integrations: [fluentCart({ storeUrl, storeKey })]`.
 * Pages read the settings through `@fluent-cart/astro/client`.
 *
 * @param {{ storeUrl: string, storeKey: string }} options
 */
export default function fluentCart(options) {
  if (!options || !options.storeUrl || !options.storeKey) {
    throw new Error('@fluent-cart/astro: storeUrl and storeKey are required.');
  }

  const config = { storeUrl: options.storeUrl, storeKey: options.storeKey };

  return {
    name: '@fluent-cart/astro',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            // Vite, not Node, loads the elements on the server too (astro dev), so their
            // '#fluent-cart/config' import is the plugin's below and not the env fallback
            ssr: { noExternal: ['@fluent-cart/elements'] },
            plugins: [{
              // The kit's '#fluent-cart/config' import (package.json imports) is the virtual module below. Before Vite's
              // resolver, which would answer it from package.json; through the plugin chain, so a test's own config still wins
              name: 'fluent-cart-config-import',
              enforce: 'pre',
              resolveId(id, importer, options) {
                return id === CONFIG_IMPORT ? this.resolve(VIRTUAL_ID, importer, { ...options, skipSelf: true }) : undefined;
              },
            }, {
              name: 'fluent-cart-config',
              resolveId: (id) => (id === VIRTUAL_ID ? RESOLVED_ID : undefined),
              // The store key is public by design, so it may reach the browser bundle
              load: (id) => (id === RESOLVED_ID ? `export default ${JSON.stringify(config)};` : undefined),
            }],
          },
        });
      },
    },
  };
}
