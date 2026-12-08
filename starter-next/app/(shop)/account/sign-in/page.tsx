import LoadElements from '@/components/LoadElements';

export const metadata = { title: 'Sign in', robots: { index: false } };

export default function SignIn() {
  return (
    <div className="narrow">
      <h1 className="page-title">Sign in</h1>
      <p className="muted">We email you a 6-digit code. No password needed.</p>
      <fct-sign-in redirect="/account"></fct-sign-in>
      <LoadElements names={['sign-in']} />
    </div>
  );
}
