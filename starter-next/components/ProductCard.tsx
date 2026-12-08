import type { Product } from '@fluent-cart/storefront';
import Link from 'next/link';
import { priceText, srcset } from '@/lib/store';

export default function ProductCard({ product, eager = false }: { product: Product; eager?: boolean }) {
  const image = product.images[0];
  return (
    <article className="card">
      <Link href={`/products/${product.slug}`}>
        <div className="card-media">
          {image && (
            <img
              src={image.url}
              srcSet={srcset(image)}
              sizes="(min-width: 64rem) 17rem, (min-width: 40rem) 33vw, 50vw"
              alt={image.alt || product.title}
              width={image.width ?? 800}
              height={image.height ?? 800}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
            />
          )}
        </div>
        <h2 className="card-title">{product.title}</h2>
        <p className="card-price">{product.in_stock ? priceText(product) : 'Sold out'}</p>
      </Link>
    </article>
  );
}
