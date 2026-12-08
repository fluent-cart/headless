import Link from 'next/link';
import { catalog, collectionsOf, store } from '@/lib/store';

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [info, products] = await Promise.all([store().store.info(), catalog()]);
  const collections = collectionsOf(products).slice(0, 4);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="header">
        <div className="wrap header-inner">
          <Link className="brand" href="/">{info.store.name}</Link>
          <nav aria-label="Main">
            <ul>
              <li><Link href="/products">Shop</Link></li>
              {collections.map((collection) => (
                <li key={collection.slug}><Link href={`/collections/${collection.slug}`}>{collection.name}</Link></li>
              ))}
            </ul>
          </nav>
          <div className="actions">
            <Link href="/search">Search</Link>
            <Link href="/account">Account</Link>
            <fct-cart-badge>
              <button type="button" className="fct-cart-badge-button" data-part="button" data-fct-cart-open="">
                Cart <span data-part="count" data-count="0">0</span>
              </button>
            </fct-cart-badge>
          </div>
        </div>
      </header>
      <main id="main" className="wrap">{children}</main>
      <footer className="footer"><div className="wrap">© {new Date().getFullYear()} {info.store.name}</div></footer>
    </>
  );
}
