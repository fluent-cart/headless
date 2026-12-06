/// <reference types="astro/client" />

declare module 'virtual:fluent-cart/config' {
  const config: { storeUrl: string; storeKey: string };
  export default config;
}
