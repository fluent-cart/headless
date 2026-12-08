import LoadElements from '@/components/LoadElements';

export const metadata = { title: 'Your order', robots: { index: false } };

export default function Receipt() {
  return (
    <>
      <h1 className="page-title">Thank you for your order</h1>
      <fct-receipt account-url="/account/orders"><p>Loading your receipt…</p></fct-receipt>
      <LoadElements names={['receipt']} />
    </>
  );
}
