import ProductGrid from '@/components/ProductGrid';
import { store } from '@/lib/store';

export const metadata = { title: 'Search' };

// Server-rendered per request: a GET form, so it works without JavaScript
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? '').trim();
  const products = q.length >= 2 ? (await store().store.product.list({ search: q, per_page: 24 })).products : [];
  return (
    <>
      <h1 className="page-title">Search</h1>
      <form role="search" action="/search" method="get" className="search-form">
        <label htmlFor="q">Search products</label>{' '}
        <input id="q" className="fct-input" type="search" name="q" defaultValue={q} />{' '}
        <button className="fct-button" type="submit">Search</button>
      </form>
      {q.length >= 2 && (products.length ? <ProductGrid products={products} /> : <p className="muted">No products match “{q}”.</p>)}
    </>
  );
}
