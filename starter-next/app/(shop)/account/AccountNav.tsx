import Link from 'next/link';

const links = [
  ['/account', 'Overview'], ['/account/orders', 'Orders'], ['/account/downloads', 'Downloads'], ['/account/subscriptions', 'Subscriptions'],
  ['/account/licenses', 'Licenses'], ['/account/addresses', 'Addresses'], ['/account/profile', 'Profile'],
];

export default function AccountNav() {
  return (
    <nav className="account-nav" aria-label="Account">
      <ul>{links.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
    </nav>
  );
}
