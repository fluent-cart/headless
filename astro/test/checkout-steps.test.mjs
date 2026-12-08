// The steps layout's script: one section at a time; Continue checks the step with the checkout's own rules
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './dom.mjs';

const { document } = installDom();
const { initSteps } = await import('../../elements/src/elements/checkout-steps.js');

function checkout(invalidKeys = []) {
  document.body.innerHTML = `<fct-checkout layout="steps">
    <ol><li data-step-label="1"></li><li data-step-label="2"></li><li data-step-label="3"></li></ol>
    <section data-step="1"><div id="w-email"><input name="email"></div></section>
    <section data-step="2"><div id="w-city"><input name="city"></div></section>
    <section data-step="3"><p>Payment</p></section>
    <button data-step-back hidden>Back</button><button data-step-next>Continue</button>
    <p data-part="step-status"></p></fct-checkout>`;
  const element = document.querySelector('fct-checkout');
  const bad = new Set(invalidKeys);
  const checked = [];
  element.controls = { email: { wrapper: document.getElementById('w-email') }, city: { wrapper: document.getElementById('w-city') } };
  element.validate = (key) => {
    checked.push(key);
    const valid = !bad.has(key);
    element.querySelector(`[name="${key}"]`).setAttribute('aria-invalid', String(!valid));
    return valid;
  };
  return { element, bad, checked, sections: [...element.querySelectorAll('section')], next: element.querySelector('[data-step-next]'), back: element.querySelector('[data-step-back]') };
}

test('starts on Contact: only its section shows, Back is hidden, the first label is the current step', () => {
  const { element, sections, back } = checkout();
  initSteps(element);
  assert.deepEqual(sections.map((section) => section.hidden), [false, true, true]);
  assert.equal(back.hidden, true);
  assert.equal(element.querySelector('[data-step-label="1"]').getAttribute('aria-current'), 'step');
});

test('Continue checks only this step\'s fields and stays, with a message, while one fails', () => {
  const { element, bad, checked, sections, next } = checkout(['email']);
  initSteps(element);
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(checked, ['email'], 'The city field is not checked yet.');
  assert.deepEqual(sections.map((section) => section.hidden), [false, true, true]);
  assert.match(element.querySelector('[data-part="step-status"]').textContent, /Check the highlighted fields/);
  bad.delete('email');
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(sections.map((section) => section.hidden), [true, false, true]);
  assert.ok(element.querySelector('[data-step-label="1"]').hasAttribute('data-done'));
  assert.equal(element.querySelector('[data-part="step-status"]').textContent, '');
});

test('on Payment, Continue hides; Back goes back without checking; a done step\'s label goes back too', () => {
  const { element, checked, sections, next, back } = checkout();
  initSteps(element);
  next.dispatchEvent(new Event('click'));
  next.dispatchEvent(new Event('click'));
  assert.deepEqual(sections.map((section) => section.hidden), [true, true, false]);
  assert.equal(next.hidden, true);
  const before = checked.length;
  back.dispatchEvent(new Event('click'));
  assert.deepEqual(sections.map((section) => section.hidden), [true, false, true]);
  assert.equal(checked.length, before, 'Back never checks.');
  element.querySelector('[data-step-label="1"]').dispatchEvent(new Event('click'));
  assert.deepEqual(sections.map((section) => section.hidden), [false, true, true]);
  element.querySelector('[data-step-label="3"]').dispatchEvent(new Event('click'));
  assert.deepEqual(sections.map((section) => section.hidden), [false, true, true], 'A later label is not a way forward.');
});

test('pressing Continue or Back does not take focus first (a blur error would move the button mid-click)', () => {
  const { element, next, back } = checkout();
  initSteps(element);
  for (const button of [next, back]) {
    const press = new Event('mousedown', { cancelable: true });
    button.dispatchEvent(press);
    assert.equal(press.defaultPrevented, true);
  }
});
