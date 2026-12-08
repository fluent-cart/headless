import { notFound } from 'next/navigation';
import LoadElements from '@/components/LoadElements';
import AccountNav from '../AccountNav';

// The kit's account elements: each reads the signed-in customer's data live from the store
const sections = ['orders', 'order', 'downloads', 'subscriptions', 'subscription', 'licenses', 'addresses', 'profile'] as const;
type Section = (typeof sections)[number];

export const metadata = { title: 'Your account', robots: { index: false } };
export const dynamicParams = false;
export const generateStaticParams = () => sections.map((section) => ({ section }));

export default async function AccountSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  const Tag = `fct-account-${section}` as 'fct-account-orders';
  return (
    <>
      <AccountNav />
      <Tag sign-in-url="/account/sign-in" order-url="/account/order" subscription-url="/account/subscription" heading-level="1"><p>Loading…</p></Tag>
      <LoadElements names={['account']} />
    </>
  );
}
