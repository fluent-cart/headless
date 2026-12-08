// Node has no Vite: serve the virtual config module the Astro integration provides
import { register } from 'node:module';

register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(specifier, context, next) {
  if ((specifier === 'virtual:fluent-cart/config' || specifier === '#fluent-cart/config')) {
    return { url: 'data:text/javascript,' + encodeURIComponent("export default { storeUrl: 'https://shop.example.com', storeKey: 'k', fetch: (...args) => globalThis.fctFetch(...args) };"), shortCircuit: true };
  }
  return next(specifier, context);
}
`));
