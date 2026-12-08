import LoadElements from '@/components/LoadElements';
import AccountNav from './AccountNav';

export const metadata = { title: 'Your account', robots: { index: false } };

export default function Account() {
  return (
    <>
      <AccountNav />
      <fct-account-dashboard sign-in-url="/account/sign-in" order-url="/account/order" subscription-url="/account/subscription" heading-level="1"><p>Loading…</p></fct-account-dashboard>
      <LoadElements names={['account']} />
    </>
  );
}
