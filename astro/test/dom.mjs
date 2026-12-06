// A linkedom DOM as the page globals, for element tests that check real markup
import { parseHTML } from 'linkedom';

export function installDom() {
  const { window, document, HTMLElement, Element, customElements, Event, CustomEvent } = parseHTML('<!doctype html><html><body></body></html>');
  Object.assign(globalThis, { window, document, HTMLElement, Element, customElements, Event, CustomEvent });
  // linkedom has no <dialog> API: open is the attribute, as in browsers
  const proto = HTMLElement.prototype;
  if (!('showModal' in proto)) {
    Object.defineProperty(proto, 'open', { configurable: true, get() { return this.hasAttribute('open'); } });
    proto.showModal = function showModal() { this.setAttribute('open', ''); };
    proto.close = function close() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
  // A small cookie jar: the client keeps its tokens in document.cookie
  const jar = new Map();
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
    set: (line) => {
      const [pair, ...options] = String(line).split(';');
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      if (options.some((option) => option.trim() === 'max-age=0')) {
        jar.delete(name);
      } else {
        jar.set(name, pair.slice(at + 1));
      }
    },
  });
  globalThis.CSS = globalThis.CSS || { escape: (value) => String(value).replace(/[^\w-]/g, (char) => '\\' + char) };
  globalThis.location = { href: 'https://shop.example/checkout', protocol: 'https:', search: '', assign() {} };
  return { window, document };
}

export const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Answers fetch from a { 'GET path': body | (body) => Response } table */
export function routeFetch(routes) {
  const calls = [];
  globalThis.fctFetch = async (url, init = {}) => {
    const method = init.method || 'GET';
    const path = new URL(url).pathname.replace(/^.*\/storefront\//, '');
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method, path, body });
    const route = routes[method + ' ' + path];
    if (!route) {
      return json(404, { error: { code: 'not_found', message: `No route ${method} ${path}` } });
    }
    return typeof route === 'function' ? route(body) : json(200, route);
  };
  return calls;
}

export const settle = async (rounds = 10) => {
  for (let i = 0; i < rounds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
