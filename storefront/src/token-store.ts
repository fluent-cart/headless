/**
 * Where the SDK keeps cart and customer tokens. The browser default is
 * localStorage; server-rendered pages pass a cookie-backed store.
 */
export interface TokenStore {
  get(name: string): string | null | undefined;
  set(name: string, value: string): void;
  remove(name: string): void;
}

const PREFIX = 'fct_';

export function localStorageStore(storage: Storage | undefined = globalThis.localStorage): TokenStore {
  // No localStorage (SSR, private mode): keep tokens for this page load only
  if (!storage) {
    return memoryStore();
  }

  return {
    get: (name) => storage.getItem(PREFIX + name),
    set: (name, value) => storage.setItem(PREFIX + name, value),
    remove: (name) => storage.removeItem(PREFIX + name),
  };
}

export function memoryStore(): TokenStore {
  const values = new Map<string, string>();

  return {
    get: (name) => values.get(name),
    set: (name, value) => {
      values.set(name, value);
    },
    remove: (name) => {
      values.delete(name);
    },
  };
}

/** The part of Astro's `Astro.cookies` that the store uses. */
export interface CookieJar {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: Record<string, unknown>): void;
  delete(name: string, options?: Record<string, unknown>): void;
}

/** First-party cookie store for SSR, e.g. `cookieStore(Astro.cookies)`. */
export function cookieStore(cookies: CookieJar, options: Record<string, unknown> = {}): TokenStore {
  const cookieOptions = { path: '/', sameSite: 'lax', secure: true, httpOnly: true, maxAge: 60 * 60 * 24 * 30, ...options };

  return {
    get: (name) => cookies.get(PREFIX + name)?.value,
    set: (name, value) => cookies.set(PREFIX + name, value, cookieOptions),
    remove: (name) => cookies.delete(PREFIX + name, { path: cookieOptions.path }),
  };
}
