// <SignIn> draws the email step on the server, the same markup the element draws, so the page does not
// move when the script runs (the eval build measured a 0.11 layout shift on a phone without it).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { installDom } from './dom.mjs';

const renderer = await astroRenderer();
after(() => renderer?.close());

const { document } = installDom();
await import('../../elements/src/elements/sign-in.js');

/** The element's tree as [tag, sorted attributes, own text, children]. Attribute order and the
 * reflected value attribute (linkedom writes .value back) are not layout. */
const shape = (node) => [...node.children].map((child) => [
  child.tagName,
  [...child.attributes].filter((attr) => attr.name !== 'value').map((attr) => `${attr.name}=${attr.value}`).sort().join(' '),
  [...child.childNodes].filter((text) => text.nodeType === 3).map((text) => text.textContent).join(''),
  shape(child),
]);

test('SignIn renders the email step on the server', async () => {
  const html = await renderer.render('SignIn', { redirect: '/account' });
  assert.match(html, /<fct-sign-in redirect="\/account"><form class="fct-sign-in">/);
  assert.match(html, /<label for="fct-sign-in-email">Email<\/label>/);
  assert.match(html, /<button type="submit" class="fct-button" data-part="submit">Send code<\/button>/);
});

test('the element replaces it with the same markup, so nothing moves', async () => {
  const html = await renderer.render('SignIn', { redirect: '/account' });
  const server = /<fct-sign-in[^>]*>([\s\S]*?)<\/fct-sign-in>/.exec(html)[1];
  const host = document.createElement('div');
  host.innerHTML = `<fct-sign-in redirect="/account">${server}</fct-sign-in>`;
  const before = shape(host.firstElementChild);
  document.body.append(host);
  const element = host.querySelector('fct-sign-in');
  assert.deepEqual(shape(element), before);
  assert.ok(element.querySelector('form').onsubmit !== undefined);
  host.remove();
});

test('an email typed before the script ran is kept', () => {
  const host = document.createElement('div');
  host.innerHTML = '<fct-sign-in><form class="fct-sign-in"><label for="fct-sign-in-email">Email</label><input id="fct-sign-in-email" class="fct-input" type="email" name="email" autocomplete="email" required data-part="email"><button type="submit" class="fct-button" data-part="submit">Send code</button></form><p role="status" aria-live="polite" data-part="status"></p></fct-sign-in>';
  host.querySelector('input').value = 'ada@example.test';
  document.body.append(host);
  assert.equal(host.querySelector('fct-sign-in input[name="email"]').value, 'ada@example.test');
  host.remove();
});
