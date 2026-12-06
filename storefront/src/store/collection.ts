import type { components } from '../schema.js';
import type { RequestOptions } from '../client.js';

export type Collection = components['schemas']['Collection'];

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

export function collectionApi(request: Request) {
  return {
    /** Every product category and brand. */
    list: () => request<{ collections: Collection[] }>('collections').then((data) => data.collections),
  };
}
