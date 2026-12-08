import Link from 'next/link';
import { store } from '@/lib/store';

export const metadata = { robots: { index: false } };

// The checkout's own frame: the brand, "Secure checkout" and Back to cart; no menu to leave by
export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const info = await store().store.info();
  return (
    <>
      <header className="checkout-header">
        <div className="checkout-page">
          <Link className="brand" href="/">{info.store.name}</Link>
          <span className="secure">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
            <span>Secure checkout</span>
          </span>
          <button type="button" className="back" data-fct-cart-open="">Back to cart</button>
        </div>
      </header>
      <main className="checkout-page">{children}</main>
    </>
  );
}
