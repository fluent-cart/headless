"""Turns catalog.py into seed/catalog.json in FluentCart's dummy-importer format.
Image URLs use the {assets} placeholder; seed.php replaces it with the URL the images are served from."""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(__file__))
from catalog import PRODUCTS, REVIEWS, COUPON
from stories import STORIES

IMAGES = os.path.join(os.path.dirname(__file__), '..', 'images')


def size(name):
    out = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', os.path.join(IMAGES, name + '.jpg')], capture_output=True, text=True, check=True).stdout
    return re.search(r'pixelWidth: (\d+)', out).group(1), re.search(r'pixelHeight: (\d+)', out).group(1)


def rich(html):
    def img(m):
        name, alt = m.group(1), m.group(2)
        w, h = size(name)
        return f'<img src="{A}{name}.jpg" width="{w}" height="{h}" alt="{alt}" loading="lazy" decoding="async">'
    return re.sub(r'\{img:([a-z0-9-]+)\|([^}]*)\}', img, html)

A = '{assets}/'


def url(name):
    return A + name + '.jpg'


def gallery(p):
    return [url(i['file']) for i in p['images']]


def variant(title, price, compare=None, images=None, other=None, fulfillment='physical'):
    v = {
        'variation_title': title, 'item_price': str(price), 'compare_price': str(compare or 0),
        'stock_status': 'in-stock', 'manage_stock': '0', 'fulfillment_type': fulfillment,
        'payment_type': (other or {}).get('payment_type', 'onetime'),
        'other_info': other or {'payment_type': 'onetime'},
    }
    if images:
        v['images'] = images
    return v


def entry(p):
    base = {'_slug': p['slug'], 'categories': p['collections'], 'post_title': p['title'],
            'post_excerpt': p['excerpt'], 'post_content': rich(STORIES.get(p['slug'], p['body'])), 'gallery': gallery(p)}
    fulfillment = 'digital' if p.get('digital') else 'physical'
    by_key = {i.get('key'): url(i['file']) for i in p['images'] if i.get('key')}

    if p.get('sizes'):  # colour x size: advanced variations, one image per colour
        colours = p['colours']
        base['detail'] = {'fulfillment_type': fulfillment, 'manage_stock': '0', 'variation_type': 'advanced_variations',
                          'stock_availability': 'in-stock', 'min_price': str(p['price']), 'max_price': str(p['price'])}
        base['default_variant_data'] = {'item_price': p['price'], 'compare_price': p.get('compare', 0),
                                        'total_stock': 0, 'available': 0, 'stock_status': 'in-stock'}
        base['attribute_options'] = [
            {'group': {'slug': 'colour', 'title': 'Colour', 'type': 'options'},
             'terms': [{'slug': c, 'title': c.replace('-', ' ').title()} for c in colours]},
            {'group': {'slug': 'size', 'title': 'Size', 'type': 'options'},
             'terms': [{'slug': s.lower(), 'title': s} for s in p['sizes']]},
        ]
        base['image_key_groups'] = ['colour']
        base['variant_images'] = {c: [by_key[c]] for c in colours}
        return base

    if p.get('subscription'):
        info = {'payment_type': 'subscription', 'times': 0, 'signup_fee': 0}
        if p.get('free_shipping'):
            info['free_shipping'] = 'yes'
        variants = [variant(s['name'], s['price'], s.get('compare'), [url(p['images'][0]['file'])],
                            dict(info, repeat_interval=s['interval']))
                    for s in p['subscription']]
    elif p.get('colours'):
        variants = [variant(c.replace('-', ' ').title(), p['price'], p.get('compare'), [by_key[c]]) for c in p['colours']]
    elif p.get('variant_names'):
        prices = p.get('variant_prices') or [p['price']] * len(p['variant_names'])
        variants = [variant(n, pr, p.get('compare'), [by_key[n]] if n in by_key else None, fulfillment=fulfillment)
                    for n, pr in zip(p['variant_names'], prices)]
    else:
        variants = [variant(p['title'], p['price'], p.get('compare'), fulfillment=fulfillment)]

    prices = [int(v['item_price']) for v in variants]
    base['detail'] = {'fulfillment_type': fulfillment, 'manage_stock': '0',
                      'variation_type': 'simple' if len(variants) == 1 else 'simple_variations',
                      'stock_availability': 'in-stock', 'min_price': str(min(prices)), 'max_price': str(max(prices))}
    base['variants'] = variants
    return base


def main():
    out = os.path.join(os.path.dirname(__file__), '..', 'seed')
    os.makedirs(out, exist_ok=True)
    products = [entry(p) for p in PRODUCTS]
    extras = {p['slug']: {k: p[k] for k in ('bundle', 'digital') if p.get(k)} for p in PRODUCTS if p.get('bundle') or p.get('digital')}
    json.dump(products, open(os.path.join(out, 'catalog.json'), 'w'), indent=1)
    extras['_reviews'] = [{'slug': s, 'rating': r, 'title': t, 'review': x} for s, r, t, x in REVIEWS]
    extras['_coupon'] = COUPON
    json.dump(extras, open(os.path.join(out, 'extras.json'), 'w'), indent=1)
    print(f'{len(products)} products, extras for {", ".join(extras)}')


if __name__ == '__main__':
    main()
