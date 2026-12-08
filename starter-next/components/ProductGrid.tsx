import type { Product } from '@fluent-cart/storefront';
import ProductCard from './ProductCard';

export default function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className="grid">
      {products.map((product, index) => (
        <li key={product.id}><ProductCard product={product} eager={index < 4} /></li>
      ))}
    </ul>
  );
}
