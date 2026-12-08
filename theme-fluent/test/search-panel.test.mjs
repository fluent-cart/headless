// The header search panel's content: popular searches, the largest collections, featured products, suggestions
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPanel } from '../src/lib/search.ts';
import { product, collection, image } from './fixtures.mjs';

const a = product(1, { slug: 'a', created_at: '2026-01-01 00:00:00', images: [image(1)] });
const b = product(2, { slug: 'b', created_at: '2026-03-01 00:00:00', images: [image(2)] });
const c = product(3, { slug: 'c', created_at: '2026-05-01 00:00:00', images: [] });
const collections = [collection('mugs', [a]), collection('linen', [a, b]), collection('empty', [])];

test('popular as set; the largest collections first, none empty; featured: the newest with a picture, or the chosen slugs', () => {
  const panel = searchPanel([a, b, c], collections, { popular: ['linen'], featured: [], collections: 5 }, [{ title: 'Slow mornings', href: '/journal/slow-mornings/' }]);
  assert.deepEqual(panel.popular, ['linen']);
  assert.deepEqual(panel.links.map((link) => link.label), ['Linen', 'Mugs']);
  assert.deepEqual(panel.featured.map((item) => item.slug), ['b', 'a'], 'Newest first; c has no picture.');
  assert.deepEqual(panel.suggestions, [
    { label: 'Mugs', href: '/collections/mugs/', group: 'Collections' },
    { label: 'Linen', href: '/collections/linen/', group: 'Collections' },
    { label: 'Slow mornings', href: '/journal/slow-mornings/', group: 'Journal' },
  ]);
  const chosen = searchPanel([a, b, c], collections, { popular: [], featured: ['a', 'missing', 'c'], collections: 1 });
  assert.deepEqual(chosen.featured.map((item) => item.slug), ['a'], 'Chosen slugs in order; unknown or without a picture left out.');
  assert.equal(chosen.links.length, 1);
});
