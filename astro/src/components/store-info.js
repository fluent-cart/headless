import { getClient } from '../client.js';

let info;

/**
 * Whether a logo URL answers with an image. A missing upload on WordPress often
 * redirects to the home page, so every page would load that page as an image.
 */
async function isImage(url, fetchImpl) {
  try {
    let response = await fetchImpl(url, { method: 'HEAD', redirect: 'manual' });
    // Some hosts refuse HEAD
    if (response.status === 405) {
      response = await fetchImpl(url, { method: 'GET', redirect: 'manual' });
    }
    return response.ok && String(response.headers.get('content-type') || '').startsWith('image/');
  } catch {
    return false;
  }
}

/**
 * GET /storefront/store once per build (or server start), for the store name
 * and logo in the header and footer. null when the store cannot be reached, so
 * a page still builds. A logo URL that does not answer with an image becomes null.
 *
 * @param {typeof fetch} [fetchImpl] for tests
 */
export function storeInfo(fetchImpl = globalThis.fetch) {
  if (!info) {
    info = getClient()
      .store.info()
      .then(async (result) => {
        if (result.store.logo && !(await isImage(result.store.logo, fetchImpl))) {
          return { ...result, store: { ...result.store, logo: null } };
        }
        return result;
      })
      .catch(() => null);
  }
  return info;
}

/** Forget the cached answer (tests) */
export function resetStoreInfo() {
  info = undefined;
}
