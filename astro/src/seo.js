/**
 * Structured data (schema.org JSON-LD) for product pages, built from the
 * catalog at build time: Product with its offers, and BreadcrumbList.
 */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** Text of a WordPress HTML description: no tags, entities decoded, spaces folded */
export function plainText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|br)\s*>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+\d*);/gi, (whole, name) => {
      if (name[0] === '#') {
        const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      }
      return ENTITIES[name.toLowerCase()] ?? whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const AVAILABLE = 'https://schema.org/InStock';
const SOLD_OUT = 'https://schema.org/OutOfStock';

/**
 * schema.org Product for a catalog product. `url` is the product page on this
 * site. Prices are the API's major-unit strings, as schema.org wants them.
 * An AggregateOffer when variant prices differ; aggregateRating only with reviews.
 */
export function productJsonLd(product, { url } = {}) {
  const variants = product.variants || [];
  const first = variants.find((variant) => variant.id === product.default_variant_id) || variants[0] || null;
  const brand = (product.collections || []).find((collection) => collection.type === 'brand');
  const description = plainText(product.description) || plainText(product.excerpt) || (product.seo && product.seo.description) || undefined;
  const currency = first ? first.price.currency_code : product.price_range ? product.price_range.min.currency_code : undefined;
  const pageUrl = url || product.url;

  let offers;
  const range = product.price_range;
  if (range && range.min.amount !== range.max.amount) {
    offers = {
      '@type': 'AggregateOffer',
      priceCurrency: range.min.currency_code,
      lowPrice: range.min.amount,
      highPrice: range.max.amount,
      offerCount: variants.length,
      availability: product.in_stock ? AVAILABLE : SOLD_OUT,
      url: pageUrl,
    };
  } else if (first) {
    offers = {
      '@type': 'Offer',
      priceCurrency: currency,
      price: first.price.amount,
      availability: product.in_stock ? AVAILABLE : SOLD_OUT,
      url: pageUrl,
      ...(first.sku ? { sku: first.sku } : {}),
    };
  }

  const rating = product.rating && product.rating.count >= 1 ? product.rating : null;
  return clean({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description,
    image: (product.images || []).map((image) => image.url),
    sku: first && first.sku ? first.sku : undefined,
    brand: brand ? { '@type': 'Brand', name: brand.name } : undefined,
    url: pageUrl,
    offers,
    aggregateRating: rating ? { '@type': 'AggregateRating', ratingValue: rating.average, reviewCount: rating.count } : undefined,
  });
}

/** schema.org BreadcrumbList from [{ name, url }], in page order */
export function breadcrumbJsonLd(crumbs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => clean({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: crumb.url })),
  };
}

/** JSON for a <script type="application/ld+json">: "<" escaped, so no text can close the tag */
export function jsonLdText(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function clean(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0)));
}
