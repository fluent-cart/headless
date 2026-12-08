// Catalog Astro components: the markup and parts a developer styles and scripts against
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { astroRenderer } from './render.mjs';
import { image, product, usd, variant } from './fixtures.mjs';

let renderer;
before(async () => (renderer = await astroRenderer()));
after(() => renderer?.close());
const render = (...args) => renderer.render(...args);
const count = (html, needle) => html.split(needle).length - 1;

test('Price shows a sale price with the old price struck out', async () => {
  const html = await render('Price', { price: usd('15.00'), compareAt: usd('20.00') });
  assert.match(html, /class="fct-price"/);
  assert.match(html, /data-part="now" data-sale[^>]*>\$15\.00</);
  assert.match(html, /<s data-part="was">.*\$20\.00<\/s>/);
});

test('Price ignores a compare-at price that is not higher', async () => {
  const html = await render('Price', { price: usd('20.00'), compareAt: usd('20.00') });
  assert.doesNotMatch(html, /data-part="was"/);
  assert.doesNotMatch(html, /data-sale/);
});

test('Price shows the interval and the plan terms of a subscription', async () => {
  const html = await render('Price', {
    price: usd('10.00'),
    subscription: { interval: 'monthly', times: 12, trial_days: 7, signup_fee: usd('5.00'), signup_fee_label: 'Setup fee' },
  });
  assert.match(html, /data-part="interval">\/month</);
  assert.match(html, /data-part="terms">12 payments · 7-day free trial · Setup fee \$5\.00</);
});

test('Price shows a range, one price when the range is flat, and nothing with no price', async () => {
  assert.match(await render('Price', { range: { min: usd('10.00'), max: usd('30.00') } }), /<span data-part="from">From<\/span>\s*<span data-part="now">\$10\.00<\/span>/);
  assert.doesNotMatch(await render('Price', { range: { min: usd('10.00'), max: usd('10.00') } }), /–/);
  assert.equal((await render('Price', { range: null })).trim(), '');
});

test('Price passes other attributes to its root', async () => {
  assert.match(await render('Price', { price: usd('1.00'), 'data-variant-id': 4, hidden: true }), /<span class="fct-price" data-variant-id="4" hidden/);
});

test('ProductCard links to the product and carries the data a page sorts and filters on', async () => {
  const html = await render('ProductCard', { product: product() });
  assert.match(html, /<a data-part="link" href="\/products\/kettle"/);
  assert.match(html, /data-price="20\.00"/);
  assert.match(html, /data-created="2026-11-01T10:00:00Z"/);
  assert.match(html, /data-collections="gear"/);
  assert.match(html, /<h3 data-part="title">Pour-over kettle<\/h3>/);
  assert.match(html, /alt="Kettle front"/);
  assert.match(html, /Rated 4\.6 out of 5 from 12 reviews/);
  assert.doesNotMatch(html, /data-part="flag"/);
});

test('ProductCard flags a sale and a sold-out product', async () => {
  const sale = await render('ProductCard', { product: product({ variants: [variant(1, { compare_at_price: usd('30.00') })] }) });
  assert.match(sale, /data-flag="sale">Sale</);

  const soldOut = await render('ProductCard', { product: product({ in_stock: false, variants: [variant(1, { in_stock: false, compare_at_price: usd('30.00') })] }) });
  assert.match(soldOut, /data-flag="sold-out">Sold out</);
  assert.match(soldOut, /data-sold-out/);
  assert.doesNotMatch(soldOut, /data-flag="sale"/);
});

test('ProductCard says "From" the lowest price, and strikes the old price only when every variant is on sale', async () => {
  const mixed = await render('ProductCard', { product: product({ price_range: { min: usd('39.99'), max: usd('106.99') }, variants: [variant(1, { price: usd('39.99') }), variant(2, { price: usd('106.99'), compare_at_price: usd('120.00') })] }) });
  assert.match(mixed, /From<\/span>\s*<span data-part="now">\$39\.99/);
  assert.doesNotMatch(mixed, /data-part="was"/, 'One variant on sale is not a sale price for the card.');

  const allSale = await render('ProductCard', { product: product({ price_range: { min: usd('39.99'), max: usd('106.99') }, variants: [variant(1, { price: usd('39.99'), compare_at_price: usd('49.99') }), variant(2, { price: usd('106.99'), compare_at_price: usd('120.00') })] }) });
  assert.match(allSale, /From<\/span>\s*<span data-part="now" data-sale>\$39\.99<\/span>\s*<s data-part="was">.*\$49\.99<\/s>/);
});

test('ProductCard has no rating with no reviews, and takes a custom link and heading level', async () => {
  const html = await render('ProductCard', { product: product({ rating: { average: 0, count: 0 } }), href: '/shop/kettle', headingLevel: 2 });
  assert.doesNotMatch(html, /data-part="rating"/);
  assert.match(html, /href="\/shop\/kettle"/);
  assert.match(html, /<h2 data-part="title">/);
});

test('ProductInfo shows no stars and no rating text for a product with no reviews', async () => {
  const html = await render('ProductInfo', { product: product({ rating: { average: 0, count: 0 } }) });
  assert.doesNotMatch(html, /fct-stars|data-part="rating"|★|☆|0 reviews?</);
});

test('ProductInfo shows the rating for one review', async () => {
  const html = await render('ProductInfo', { product: product({ rating: { average: 5, count: 1 } }) });
  assert.match(html, /<a data-part="rating" href="#reviews">/);
  assert.match(html, /5 · 1 review</);
});

test('ProductDescription renders the product HTML under a Description heading', async () => {
  const html = await render('ProductDescription', { product: product({ description: '<h3>Care</h3><ul><li>Hand wash</li></ul>' }) });
  assert.match(html, /<section class="fct-product-description" aria-labelledby="fct-description-7">/);
  assert.match(html, /<h2 id="fct-description-7" data-part="title">Description<\/h2>/);
  assert.match(html, /<div data-part="body"><h3>Care<\/h3><ul><li>Hand wash<\/li><\/ul><\/div>/);
});

test('ProductDescription renders nothing for an empty description', async () => {
  for (const description of ['', '<p></p>', '<p>&nbsp;</p>\n']) {
    assert.equal((await render('ProductDescription', { product: product({ description }) })).trim(), '', JSON.stringify(description));
  }
  assert.match(await render('ProductDescription', { product: product({ description: '<p><img src="x.jpg" alt="Size chart"></p>' }) }), /Size chart/);
});

test('ProductGrid lists a card per product and keeps the empty state hidden', async () => {
  const html = await render('ProductGrid', { products: [product(), product({ id: 8, slug: 'mug' })] });
  assert.equal(count(html, 'class="fct-product-card"'), 2);
  assert.match(html, /<li data-part="empty" hidden/);
});

test('ProductGrid shows its empty state with no products, and skeleton cards while loading', async () => {
  const empty = await render('ProductGrid', { products: [] });
  assert.match(empty, /<li data-part="empty">/);
  assert.match(empty, /No products in this collection\./);

  const loading = await render('ProductGrid', { products: [], loading: 3 });
  assert.equal(count(loading, 'data-part="skeleton"'), 3);
  assert.match(loading, /<li data-part="empty" hidden/);
});

test('ProductGallery shows the first image and a thumbnail per image', async () => {
  const html = await render('ProductGallery', { product: product() });
  assert.equal(count(html, 'data-part="main"'), 2);
  assert.match(html, /<figure data-part="main" data-fct-frame data-index="1" data-image-url="[^"]+img-2\.jpg" hidden/);
  assert.equal(count(html, 'data-part="thumb"'), 2);
  assert.match(html, /data-index="0" aria-current="true" aria-label="Show image 1 of 2"/);
  // An image with no alt text gets the product title
  assert.match(html, /alt="Pour-over kettle"/);
});

test('ProductCard with no image shows the placeholder frame, with no img and no alt text', async () => {
  const html = await render('ProductCard', { product: product({ images: [] }) });
  assert.match(html, /<div data-part="media" data-fct-frame>\s*<\/div>/);
  assert.doesNotMatch(html, /<img/);
});

test('every product image sits in a frame, so a failed load shows the placeholder', async () => {
  const card = await render('ProductCard', { product: product() });
  assert.match(card, /data-part="media" data-fct-frame>\s*<img/);
  const gallery = await render('ProductGallery', { product: product() });
  assert.equal(count(gallery, 'data-fct-frame'), 4);
});

test('ProductGallery starts on the default variant image when the gallery has the same file (WordPress "-1" copy)', async () => {
  const hoodie = product({
    default_variant_id: 2,
    images: [image(1), { ...image(2), url: 'https://shop.example.com/classic-hoodie-2.jpeg', id: 76271 }],
    variants: [variant(1), variant(2, { image: { ...image(9), id: 76276, url: 'https://shop.example.com/classic-hoodie-2-1.jpeg' } })],
  });
  const html = await render('ProductGallery', { product: hoodie });
  assert.match(html, /<figure data-part="main" data-fct-frame data-index="0" [^>]*hidden/);
  assert.doesNotMatch(html, /data-index="1" data-image-url="[^"]+" hidden/);
  assert.match(html, /data-index="1" aria-current="true"/);
  assert.match(html, /data-variant-targets="\{&quot;2&quot;:\{&quot;index&quot;:1\}\}"/);
});

test('ProductGallery shows a variant image the gallery lacks in its own figure, with no thumbnail current', async () => {
  const html = await render('ProductGallery', {
    product: product({ default_variant_id: 2, variants: [variant(1), variant(2, { title: 'Mustard', image: { ...image(9), url: 'https://shop.example.com/mustard.jpeg' } })] }),
  });
  assert.match(html, /<figure data-part="main" data-fct-frame data-variant-id="2" data-image-url="https:\/\/shop\.example\.com\/mustard\.jpeg">/);
  assert.match(html, /alt="Pour-over kettle – Mustard"/);
  assert.doesNotMatch(html, /aria-current="true"/);
  assert.match(html, /data-index="0" [^>]*hidden/);
});

test('ProductGallery has no thumbnails for one image and a placeholder for none', async () => {
  assert.doesNotMatch(await render('ProductGallery', { product: product({ images: [image(1)] }) }), /data-part="thumbs"/);
  assert.match(await render('ProductGallery', { product: product({ images: [] }) }), /data-part="placeholder" data-fct-frame aria-hidden="true"/);
});

test('VariantPicker renders radios, disables a sold-out variant and shows a plan interval', async () => {
  const html = await render('VariantPicker', {
    product: product({
      default_variant_id: 2,
      variants: [
        variant(1, { in_stock: false }),
        variant(2),
        variant(3, { payment_type: 'subscription', price: usd('9.00'), subscription: { interval: 'yearly', times: 0, trial_days: 0, signup_fee: null, signup_fee_label: '' } }),
      ],
    }),
  });
  assert.equal(count(html, 'type="radio"'), 3);
  assert.match(html, /value="1" disabled/);
  assert.match(html, /value="2" checked/);
  assert.match(html, /Sold out/);
  assert.match(html, /\$9\.00\/year/);
});

test('VariantPicker renders nothing for one variant', async () => {
  assert.equal((await render('VariantPicker', { product: product() })).replace(/<script[\s\S]*?<\/script>/g, '').trim(), '');
});

test('CollectionNav marks the current collection and links each one', async () => {
  const html = await render('CollectionNav', { collections: [{ slug: 'gear', name: 'Gear' }, { slug: 'beans', name: 'Beans' }], current: 'beans' });
  assert.match(html, /<nav class="fct-collection-nav" aria-label="Collections">/);
  assert.match(html, /data-collection="" href="\/products">All</);
  assert.match(html, /data-collection="beans" href="\/products\?collection=beans" aria-current="page">Beans</);
  assert.doesNotMatch(html, /data-collection="gear"[^>]*aria-current/);
});

test('ProductInfo shows the selected variant and keeps the others in the HTML, hidden', async () => {
  const html = await render('ProductInfo', {
    product: product({ default_variant_id: 2, variants: [variant(1, { price: usd('18.00') }), variant(2, { price: usd('22.00') })] }),
  });
  assert.match(html, /<h1 data-part="title">Pour-over kettle<\/h1>/);
  assert.match(html, /data-part="price" data-variant-id="1" hidden/);
  assert.doesNotMatch(html, /data-part="price" data-variant-id="2" hidden/);
  assert.match(html, /<fct-add-to-cart variation-id="2" quantity="1">/);
  assert.doesNotMatch(html, /Steel|data-part="description"|<details/, 'The long description is not in the buy box.');
  assert.match(html, /data-part="excerpt">Slow, even pours\.</);
  assert.match(html, /4\.6 · 12 reviews/);
});

test('ProductInfo has a hidden sticky buy bar for phones, with the title and an Add to cart', async () => {
  const html = await render('ProductInfo', { product: product() });
  assert.match(html, /<div data-part="sticky-buy" hidden>\s*<span data-part="sticky-title">Pour-over kettle<\/span>/);
  assert.match(html, /<button type="button" class="fct-button" data-part="sticky-add">Add to cart<\/button>/);
});

test('ProductInfo disables add to cart when the selected variant is sold out', async () => {
  const html = await render('ProductInfo', { product: product({ variants: [variant(1, { in_stock: false })] }) });
  assert.match(html, /data-part="add" disabled>Add to cart/);
  assert.match(html, /data-in-stock="false"[^>]*>\s*Sold out/);
});

test('ProductInfo starts on an in-stock variant when the default one is sold out', async () => {
  const html = await render('ProductInfo', { product: product({ default_variant_id: 1, variants: [variant(1, { in_stock: false }), variant(2)] }) });
  assert.match(html, /<fct-add-to-cart variation-id="2"/);
  assert.match(html, /value="2" checked/);
});

test('ProductInfo has no buy row for a product with no variants', async () => {
  const html = await render('ProductInfo', { product: product({ variants: [], default_variant_id: null, price_range: null }) });
  assert.doesNotMatch(html, /fct-add-to-cart/);
  assert.match(html, /Not for sale/);
});

const attr = (html, name) => {
  const match = new RegExp(`${name}="([^"]*)"`).exec(html);
  return match ? JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&#34;/g, '"').replace(/&amp;/g, '&')) : null;
};

test('ProductCard carries its GA4 item: SKU as item_id, the default variant price, the category', async () => {
  const html = await render('ProductCard', { product: product({ variants: [variant(1, { sku: 'KET-1' }), variant(2, { price: usd('25.00') })], default_variant_id: 1 }) });
  assert.deepEqual(attr(html, 'data-fct-item'), { item_id: 'KET-1', item_name: 'Pour-over kettle', item_variant: 'Size 1', item_category: 'Gear', price: 20, quantity: 1 });
});

test('ProductGrid names its list for analytics; FeaturedProducts uses its title', async () => {
  assert.match(await render('ProductGrid', { products: [product()], listName: 'All products' }), /data-fct-list-id="all_products" data-fct-list-name="All products"/);
  assert.match(await render('FeaturedProducts', { products: [product()], title: 'New in' }), /data-fct-list-id="featured_new_in" data-fct-list-name="New in"/);
});

test('ProductInfo carries view_item and the category for add_to_cart; a one-variant product has no item_variant', async () => {
  const html = await render('ProductInfo', { product: product({ variants: [variant(1)] }) });
  assert.deepEqual(attr(html, 'data-fct-view-item'), { currency: 'USD', value: 20, items: [{ item_id: '1', item_name: 'Pour-over kettle', item_category: 'Gear', price: 20, quantity: 1 }] });
  assert.deepEqual(attr(html, 'data-fct-product'), { item_category: 'Gear' });
});

test('VariantPicker swatches: a variant with its own picture shows it in its chip; none without the option', async () => {
  const two = product({ variants: [variant(1, { image: image(5) }), variant(2)] });
  const html = await render('VariantPicker', { product: two, swatches: true });
  assert.match(html, /data-swatches/);
  assert.equal(count(html, 'data-part="option-swatch"'), 1, 'Only the variant with a picture.');
  assert.match(html, /<img data-part="option-swatch" src="https:\/\/shop\.example\.com\/img-5-300\.jpg" alt="" width="28" height="28" loading="lazy">\s*<span data-part="option-title">Size 1<\/span>/);
  assert.equal(count(await render('VariantPicker', { product: two }), 'option-swatch'), 0);
  assert.match(await render('ProductInfo', { product: two, swatches: true }), /data-part="option-swatch"/);
});

test('ProductDescription loads its pictures lazily unless the HTML says how', async () => {
  const html = await render('ProductDescription', { product: product({ description: '<figure><img src="/a.jpg" alt="A" width="800" height="600"><figcaption>A</figcaption></figure><img loading="eager" src="/b.jpg" alt="B">' }) });
  assert.match(html, /<img loading="lazy" decoding="async" src="\/a\.jpg" alt="A" width="800" height="600">/);
  assert.match(html, /<img loading="eager" src="\/b\.jpg" alt="B">/);
});

test('ProductInfo: pickerLabel names the variant list', async () => {
  const two = product({ variants: [product().variants[0], { ...product().variants[0], id: 999, title: 'Ink' }] });
  assert.match(await render('ProductInfo', { product: two, pickerLabel: 'Glaze' }), /<legend data-part="label">Glaze<\/legend>/);
  assert.match(await render('ProductInfo', { product: two }), /<legend data-part="label">Option<\/legend>/);
});
