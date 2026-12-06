import type { components, operations } from '../schema.js';
import type { RequestOptions } from '../client.js';

export type Product = components['schemas']['Product'];
export type Variant = components['schemas']['Variant'];
export type Image = components['schemas']['Image'];
export type ProductList = components['schemas']['ProductList'];
export type Review = components['schemas']['Review'];
export type ReviewList = components['schemas']['ReviewList'];
export type ProductListQuery = NonNullable<operations['listProducts']['parameters']['query']>;
export type ReviewListQuery = NonNullable<operations['listProductReviews']['parameters']['query']>;

type Request = <T>(path: string, init?: RequestOptions) => Promise<T>;

export function productApi(request: Request) {
  const list = (query: ProductListQuery = {}, options: { signal?: AbortSignal } = {}) =>
    request<ProductList>('products', { query, ...(options.signal ? { signal: options.signal } : {}) });

  return {
    /**
     * One page of published products. Pass `next_cursor` back as `cursor` for the next page.
     * `search` matches the title. `signal` cancels a call no longer needed (a newer search).
     */
    list,

    /** Every published product, page by page. For builds and content loaders. */
    async *listAll(query: Omit<ProductListQuery, 'cursor'> = {}): AsyncGenerator<Product> {
      let cursor: string | undefined;
      do {
        const page = await list({ per_page: 100, ...query, cursor });
        yield* page.products;
        cursor = page.next_cursor ?? undefined;
      } while (cursor);
    },

    /** One published product by slug. Throws StorefrontError `product_not_found` (404). */
    retrieve: (slug: string, query: { currency?: string } = {}) =>
      request<{ product: Product }>('products/' + encodeURIComponent(slug), { query }).then((data) => data.product),

    /** Approved reviews of a product, newest first. */
    reviews: (slug: string, query: ReviewListQuery = {}) =>
      request<ReviewList>('products/' + encodeURIComponent(slug) + '/reviews', { query }),
  };
}
