import type { Metadata } from 'next';
// Your styles first, then the kit's: at equal (zero) specificity the kit's element styles win; tokens on :root still override them
import './globals.css';
import '@fluent-cart/elements/theme.css';
import LoadElements from '@/components/LoadElements';
import { store } from '@/lib/store';

export async function generateMetadata(): Promise<Metadata> {
  const info = await store().store.info();
  return { title: { default: info.store.name, template: `%s · ${info.store.name}` } };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* The cart drawer, on every page; <fct-cart-badge> and data-fct-cart-open buttons open it */}
        <fct-cart checkout-url="/checkout"></fct-cart>
        <LoadElements names={['cart']} />
      </body>
    </html>
  );
}
