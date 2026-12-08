/**
 * Outside Astro (Next.js and other bundlers): the store from public environment variables, which
 * the bundler writes into the build. The store key is public by design.
 *
 *   NEXT_PUBLIC_FCT_STORE_URL=https://store.example.com
 *   NEXT_PUBLIC_FCT_STORE_KEY=…
 */
let storeUrl;
let storeKey;
try {
  // Written as whole expressions, so Next.js can replace them at build time
  storeUrl = process.env.NEXT_PUBLIC_FCT_STORE_URL;
  storeKey = process.env.NEXT_PUBLIC_FCT_STORE_KEY;
} catch (error) {
  // No process in this browser bundle: nothing set
}

export default { storeUrl: storeUrl || '', storeKey: storeKey || '' };
