import { notFound } from 'next/navigation';
import ProductGrid from '@/components/ProductGrid';
import { catalog, collectionsOf } from '@/lib/store';

export const revalidate = 3600;

export async function generateStaticParams() {
  return collectionsOf(await catalog()).map((collection) => ({ slug: collection.slug }));
}

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const collection = collectionsOf(await catalog()).find((item) => item.slug === slug);
  if (!collection) notFound();
  return (
    <>
      <h1 className="page-title">{collection.name}</h1>
      <ProductGrid products={collection.products} />
    </>
  );
}
