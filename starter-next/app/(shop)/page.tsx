import ProductGrid from '@/components/ProductGrid';
import { catalog, store } from '@/lib/store';

// Static; the store's rebuild hook refreshes it (app/api/revalidate), and once an hour at most otherwise
export const revalidate = 3600;

export default async function Home() {
  const [info, products] = await Promise.all([store().store.info(), catalog()]);
  const newest = [...products].sort((a, b) => (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0)).slice(0, 8);
  return (
    <>
      <h1 className="page-title">{info.store.name}</h1>
      <ProductGrid products={newest} />
    </>
  );
}
