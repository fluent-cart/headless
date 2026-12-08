import ProductGrid from '@/components/ProductGrid';
import { catalog } from '@/lib/store';

export const revalidate = 3600;
export const metadata = { title: 'Shop' };

export default async function Products() {
  return (
    <>
      <h1 className="page-title">All products</h1>
      <ProductGrid products={await catalog()} />
    </>
  );
}
