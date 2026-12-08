import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import BuyBox from '@/components/BuyBox';
import { catalog } from '@/lib/store';

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await catalog()).map((product) => ({ slug: product.slug }));
}

const find = async (slug: string) => (await catalog()).find((product) => product.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await find((await params).slug);
  return product ? { title: product.seo.title || product.title, description: product.seo.description || product.excerpt } : {};
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const product = await find((await params).slug);
  if (!product) notFound();
  // Product structured data for search engines, from the catalog
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.images.map((image) => image.url),
    description: product.seo.description || product.excerpt,
    offers: product.price_range && {
      '@type': 'AggregateOffer',
      priceCurrency: product.price_range.min.currency_code,
      lowPrice: product.price_range.min.amount,
      highPrice: product.price_range.max.amount,
      availability: product.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <BuyBox product={product} />
    </>
  );
}
