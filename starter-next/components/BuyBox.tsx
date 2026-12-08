'use client';
/**
 * The product's options (or its variants as a list), the chosen variant's price and picture, and
 * Add to cart (<fct-add-to-cart>, which updates the cart drawer). Prices here are the catalog's;
 * the cart and checkout take the store's live prices.
 */
import { useState } from 'react';
import type { Product } from '@fluent-cart/storefront';
import { available, choicesOf, choose, resolveVariant } from '@/lib/variants.mjs';
import { money, srcset } from '@/lib/store';

export default function BuyBox({ product }: { product: Product }) {
  const [choices, setChoices] = useState<Record<string, string>>(() => choicesOf(product, product.default_variant_id));
  const [listed, setListed] = useState<number | null>(product.default_variant_id ?? product.variants[0]?.id ?? null);
  const hasOptions = product.options.length > 0;
  const variant = hasOptions ? resolveVariant(product, choices) : product.variants.find((item) => item.id === listed) ?? null;
  const pictures = [variant?.image, ...product.images].filter(Boolean) as Product['images'];
  const [picked, setPicked] = useState(0);
  const picture = pictures[Math.min(picked, pictures.length - 1)];
  const onSale = variant?.compare_at_price && Number(variant.compare_at_price.amount) > Number(variant.price.amount);

  return (
    <div className="product">
      <div className="gallery">
        {picture && (
          <img src={picture.url} srcSet={srcset(picture)} sizes="(min-width: 64rem) 36rem, 100vw" alt={picture.alt || product.title} width={picture.width ?? 1000} height={picture.height ?? 1000} fetchPriority="high" />
        )}
        {product.images.length > 1 && (
          <div className="thumbs">
            {product.images.map((image, index) => (
              <button key={image.url} type="button" aria-label={`Picture ${index + 1}`} aria-pressed={picture?.url === image.url} onClick={() => setPicked(variant?.image ? index + 1 : index)}>
                <img src={(image.sizes[0] ?? image).url} alt="" width={64} height={64} loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="buy">
        <h1>{product.title}</h1>
        <p className="price">
          {variant ? money(variant.price) : 'Not available'}
          {onSale && <s>{money(variant!.compare_at_price!)}</s>}
        </p>
        {hasOptions
          ? product.options.map((option) => (
              <fieldset key={option.slug} className="option">
                <legend>{option.name}</legend>
                {option.values.map((value) => (
                  <label key={value.slug}>
                    <input
                      type="radio"
                      name={option.slug}
                      value={value.slug}
                      checked={choices[option.slug] === value.slug}
                      disabled={!available(product, choices, option.slug, value.slug)}
                      onChange={() => { setChoices(choose(product, choices, option.slug, value.slug)); setPicked(0); }}
                    />
                    <span>{value.name}</span>
                  </label>
                ))}
              </fieldset>
            ))
          : product.variants.length > 1 && (
              <fieldset className="option">
                <legend>Option</legend>
                {product.variants.map((item) => (
                  <label key={item.id}>
                    <input type="radio" name="variant" checked={listed === item.id} onChange={() => { setListed(item.id); setPicked(0); }} />
                    <span>{item.title}</span>
                  </label>
                ))}
              </fieldset>
            )}
        {variant && variant.in_stock ? (
          <fct-add-to-cart key={variant.id} variation-id={String(variant.id)}>
            {/* The element's own button, drawn here so nothing moves when it loads */}
            <button type="button" className="fct-button" data-part="button">Add to cart</button>
          </fct-add-to-cart>
        ) : (
          <p className="muted">Sold out</p>
        )}
        {product.description && <div className="description" dangerouslySetInnerHTML={{ __html: product.description }} />}
      </div>
    </div>
  );
}
