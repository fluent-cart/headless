const VIRTUAL_ID = 'virtual:fluent-cart/config';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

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
            plugins: [{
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
