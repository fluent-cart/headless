// Node has no Vite: serve the virtual config module the Astro integration provides
import { register } from 'node:module';

// astro.config.mjs reads the store from .env, which a fresh clone does not have (and the tests must not
// use a real store): every test process gets the same placeholders. The store answers through globalThis.fctFetch.
process.env.FCT_STORE_URL = 'https://store.example.test';
process.env.FCT_STORE_KEY = 'fct_pk_test_placeholder';
process.env.FCT_SITE_URL = 'http://localhost:4321';

register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(specifier, context, next) {
  if ((specifier === 'virtual:fluent-cart/config' || specifier === '#fluent-cart/config')) {
    return { url: 'data:text/javascript,' + encodeURIComponent("export default { storeUrl: 'https://shop.example.com', storeKey: 'k', fetch: (...args) => globalThis.fctFetch(...args) };"), shortCircuit: true };
  }
  return next(specifier, context);
}
`));
