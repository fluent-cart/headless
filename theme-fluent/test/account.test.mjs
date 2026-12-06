// The account frame's script: Sign out and Licenses in the menu, and the phone tab strip
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, settle } from '../../astro/test/dom.mjs';

const { document } = installDom();
const { initAccountShell } = await import('../src/scripts/account-shell.js');

const frame = () => {
  document.body.innerHTML = `<div data-tf-me data-empty><span data-tf-initials></span><strong data-tf-name></strong><span data-tf-email></span></div><nav class="tf-account-nav"><a href="/account">Dashboard</a><a href="/account/licenses" data-feature="licenses" hidden>Licenses</a><a href="/account/profile" aria-current="page">Profile</a><button type="button" data-tf-sign-out hidden>Sign out</button></nav>`;
  return document;
};
const client = ({ signedIn, licenses, customer = null }) => ({
  auth: { isSignedIn: () => signedIn, customer: () => customer },
  store: { info: async () => ({ features: { licenses } }) },
});

test('a signed-in customer gets Sign out, which ends the session and goes to the sign-in page', async () => {
  const root = frame();
  const left = [];
  await initAccountShell(root, { client: client({ signedIn: true, licenses: false }), leave: (url) => left.push(url) });
  const button = root.querySelector('[data-tf-sign-out]');
  assert.equal(button.hidden, false);
  button.dispatchEvent(new Event('click'));
  await settle();
  assert.deepEqual(left, ['/account/sign-in']);
});

test('signed out: no Sign out button; Licenses shows only when the store sells licenses', async () => {
  let root = frame();
  await initAccountShell(root, { client: client({ signedIn: false, licenses: false }) });
  assert.equal(root.querySelector('[data-tf-sign-out]').hidden, true);
  assert.equal(root.querySelector('[data-feature="licenses"]').hidden, true);

  root = frame();
  await initAccountShell(root, { client: client({ signedIn: false, licenses: true }) });
  assert.equal(root.querySelector('[data-feature="licenses"]').hidden, false);
});

test('the account card shows the signed-in customer: initials, name, email', async () => {
  const root = frame();
  await initAccountShell(root, { client: client({ signedIn: true, licenses: false, customer: { email: 'portal.test@fluentcart.test', first_name: 'Portal', last_name: 'Tester' } }) });
  const me = root.querySelector('[data-tf-me]');
  assert.equal(me.hasAttribute('data-empty'), false);
  assert.deepEqual([me.querySelector('[data-tf-initials]').textContent, me.querySelector('[data-tf-name]').textContent, me.querySelector('[data-tf-email]').textContent], ['PT', 'Portal Tester', 'portal.test@fluentcart.test']);

  const signedOut = frame();
  await initAccountShell(signedOut, { client: client({ signedIn: false, licenses: false }) });
  // Signed out: the card keeps its room (no layout shift when a session shows it) but stays invisible
  assert.equal(signedOut.querySelector('[data-tf-me]').hasAttribute('data-empty'), true);
});
