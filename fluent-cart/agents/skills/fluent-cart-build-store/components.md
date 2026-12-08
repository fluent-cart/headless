# @fluent-cart/astro 0.2.0: components, elements and tokens

<!-- Generated from the kit source by npx fluent-cart init. Do not edit: the next init replaces it. -->

Every component's import, props (type, default, note), slots and `data-part` names; every `<fct-*>` element; every token. The same data as JSON: `components.json`. What each variant looks like: the kit README ("Design variants").

## Components

### Account

`import Account from '@fluent-cart/astro/Account.astro';`

One part of the signed-in customer's account. Each part loads its own data in the browser with the customer token.

| Prop | Type | Default | Note |
|---|---|---|---|
| `section` (required) | `'dashboard' \| 'profile' \| 'addresses' \| 'orders' \| 'order' \| 'downloads' \| 'subscriptions' \| 'subscription' \| 'licenses'` |  |  |
| `signInUrl` | `string` | `'/account/sign-in'` |  |
| `orderUrl` | `string` | `'/account/order'` |  |
| `subscriptionUrl` | `string` | `'/account/subscription'` |  |
| `headingLevel` | `number` | `2` | The level of the element's page header (default 2); 1 when the page has no heading of its own |

### Banner

`import Banner from '@fluent-cart/astro/Banner.astro';`

A wide announcement block: a heading, a line of text and one action.

| Prop | Type | Default | Note |
|---|---|---|---|
| `title` (required) | `string` |  |  |
| `text` | `string` |  |  |
| `action` | `{ href: string; label: string }` |  |  |
| `variant` | `'accent' \| 'soft' \| 'outline'` |  |  |
| `headingLevel` | `2 \| 3` | `2` |  |

Parts (`data-part`): `action`, `copy`, `text`, `title`.

### CheckoutForm

`import CheckoutForm from '@fluent-cart/astro/CheckoutForm.astro';`

The store's checkout form, built in the browser from GET checkout/manifest: the fields from Settings → Checkout Fields, shipping rates, tax, totals and the payment step. After payment the shopper goes to `receiptUrl`.

| Prop | Type | Default | Note |
|---|---|---|---|
| `receiptUrl` | `string` | `'/receipt'` |  |
| `layout` | `'classic' \| 'split' \| 'steps'` |  |  |
| `columns` | `boolean` | `false` | @deprecated: layout="classic" |
| `labelStyle` | `'grouped' \| 'docked' \| 'floating' \| 'placeholder'` |  | grouped (the default), docked, floating or placeholder |
| `paymentView` | `'logo' \| 'radio'` |  |  |
| `signInUrl` | `string` | `'/account/sign-in'` |  |
| `backUrl` | `string` | `'/'` | split: the "Back to store" link |
| `summary` | `'card' \| 'minimal' \| 'collapsible'` |  |  |
| `payment` | `'cards' \| 'list' \| 'tabs' \| 'accordion'` |  |  |
| `pay` | `'full' \| 'lock' \| 'large'` |  |  |
| `express` | `'divider' \| 'boxed'` |  |  |
| `coupon` | `'inline' \| 'link'` |  |  |
| `trust` | `boolean \| { returns?: string }` |  | A trust line under the checkout: true for the padlock and the accepted methods, or { returns } to add your returns line |

Slots: `default`.

Parts (`data-part`): `aside`, `back`, `coupon-link`, `details-toggle`, `main`, `panel`, `panel-head`, `step-nav`, `step-number`, `step-status`, `steps`, `store`, `summary-bar`.

### CheckoutTrust

`import CheckoutTrust from '@fluent-cart/astro/CheckoutTrust.astro';`

A quiet trust line for a checkout: a padlock, the payment methods the store accepts (from GET /storefront/store at build time) and, if you give one, your returns line. Static HTML: it adds no script.

| Prop | Type | Default | Note |
|---|---|---|---|
| `returns` | `string` |  |  |
| `methods` | `string[]` |  | Override the accepted methods' names |

Parts (`data-part`): `trust`, `trust-icon`, `trust-returns`.

### CollectionNav

`import CollectionNav from '@fluent-cart/astro/CollectionNav.astro';`

Collection links as pills, with "All" first. The current one has aria-current.

| Prop | Type | Default | Note |
|---|---|---|---|
| `collections` (required) | `{ slug: string; name: string }[]` |  |  |
| `current` | `string \| null` | `null` |  |
| `href` | `(slug: string) => string` | `(slug: string) => `/products?collection=${encodeURIComponent(slug)}`` |  |
| `allHref` | `string` | `'/products'` |  |
| `allLabel` | `string` | `'All'` |  |
| `label` | `string` | `'Collections'` |  |

Parts (`data-part`): `link`, `list`.

### CollectionTiles

`import CollectionTiles from '@fluent-cart/astro/CollectionTiles.astro';`

Links to collections as picture tiles.

| Prop | Type | Default | Note |
|---|---|---|---|
| `collections` (required) | `{ title: string; href: string; image?: any; count?: number }[]` |  |  |
| `variant` | `'label-below' \| 'overlay' \| 'circles' \| 'chips'` |  |  |
| `label` | `string` | `'Collections'` | A label for the list (default "Collections") |

Parts (`data-part`): `count`, `item`, `label`, `letter`, `link`, `media`, `title`.

### FeaturedProducts

`import FeaturedProducts from '@fluent-cart/astro/FeaturedProducts.astro';`

A titled row of products with a "View all" link.

| Prop | Type | Default | Note |
|---|---|---|---|
| `products` (required) | `any[]` |  |  |
| `title` | `string` | `'Featured'` |  |
| `limit` | `number` | `4` |  |
| `href` | `string` | `'/products'` |  |
| `linkLabel` | `string` | `'View all'` |  |

Parts (`data-part`): `head`, `link`, `title`.

### Hero

`import Hero from '@fluent-cart/astro/Hero.astro';`

A large intro block: eyebrow, heading, text, buttons and pictures.

| Prop | Type | Default | Note |
|---|---|---|---|
| `title` (required) | `string` |  |  |
| `eyebrow` | `string` |  |  |
| `text` | `string` |  |  |
| `actions` | `{ href: string; label: string; secondary?: boolean }[]` | `[]` |  |
| `image` | `any` |  |  |
| `variant` | `'split' \| 'full-bleed' \| 'centered' \| 'collage' \| 'video'` |  |  |
| `images` | `any[]` | `[]` | collage: up to 3 pictures |
| `video` | `{ src: string; poster?: any; type?: string }` |  | video: a muted loop; `poster` is a Storefront API image |
| `headingLevel` | `1 \| 2` | `1` | The heading level (default 1: a hero usually opens the page) |

Slots: `media`.

Parts (`data-part`): `actions`, `copy`, `eyebrow`, `media`, `text`, `tile`, `title`, `video`.

### Image

`import Image from '@fluent-cart/astro/Image.astro';`

A Storefront API image with srcset from its WordPress sizes. Put it in a [data-fct-frame] element to get the placeholder when the image fails to load.

| Prop | Type | Default | Note |
|---|---|---|---|
| `image` (required) | `{ url: string; alt: string; width: number \| null; height: number \| null; sizes: { url: string; width: number }[]; }` |  |  |
| `sizes` | `string` | `'100vw'` |  |
| `loading` | `'lazy' \| 'eager'` | `'lazy'` |  |
| `class` | `string` |  |  |

### ImageWithText

`import ImageWithText from '@fluent-cart/astro/ImageWithText.astro';`

A picture beside a block of text and an action.

| Prop | Type | Default | Note |
|---|---|---|---|
| `title` (required) | `string` |  |  |
| `text` | `string` |  |  |
| `eyebrow` | `string` |  |  |
| `image` | `any` |  |  |
| `action` | `{ href: string; label: string }` |  |  |
| `imageSide` | `'left' \| 'right'` |  |  |
| `headingLevel` | `2 \| 3` | `2` |  |

Slots: `media`.

Parts (`data-part`): `action`, `copy`, `eyebrow`, `media`, `text`, `title`.

### LogoStrip

`import LogoStrip from '@fluent-cart/astro/LogoStrip.astro';`

A row of partner or press logos (or plain names), greyed until hovered.

| Prop | Type | Default | Note |
|---|---|---|---|
| `logos` (required) | `{ src?: string; alt: string; href?: string; width?: number; height?: number }[]` |  |  |
| `title` | `string` |  |  |

Parts (`data-part`): `item`, `list`, `title`, `wordmark`.

### Money

`import Money from '@fluent-cart/astro/Money.astro';`

Formats a Storefront API money object: { amount: "49.00", currency_code: "USD" }.

| Prop | Type | Default | Note |
|---|---|---|---|
| `money` (required) | `{ amount: string; currency_code: string }` |  |  |
| `locale` | `string` |  |  |

### Newsletter

`import Newsletter from '@fluent-cart/astro/Newsletter.astro';`

An email sign-up form. It posts to `action` (your mailing tool's form URL); the kit has no mailing list of its own.

| Prop | Type | Default | Note |
|---|---|---|---|
| `action` (required) | `string` |  |  |
| `title` | `string` | `'Join our newsletter'` |  |
| `text` | `string` |  |  |
| `button` | `string` | `'Sign up'` |  |
| `variant` | `'inline' \| 'banner'` |  |  |
| `name` | `string` | `'email'` | The email field's name (default "email") |
| `headingLevel` | `2 \| 3` | `2` |  |
| `id` | `string` | `'fct-newsletter'` |  |

Parts (`data-part`): `copy`, `form`, `text`, `title`.

### PlanPicker

`import PlanPicker from '@fluent-cart/astro/PlanPicker.astro';`

Subscription plans as cards: each variant's price per interval, its trial and sign-up fee, and "Save N%" against the monthly plan when both prices are known (never guessed). It is a VariantPicker (variant="plans"): the gallery, the buy box and the add-to-cart button follow it.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `selectedId` | `number \| null` |  |  |
| `label` | `string` | `'Plan'` |  |
| `locale` | `string` |  |  |
| `name` | `string` |  |  |

### Price

`import Price from '@fluent-cart/astro/Price.astro';`

A price: sale price with the old price struck out, "From $X" for a range, or a recurring price with its plan terms.

| Prop | Type | Default | Note |
|---|---|---|---|
| `price` | `Money \| null` |  |  |
| `compareAt` | `Money \| null` |  |  |
| `range` | `{ min: Money; max: Money } \| null` |  |  |
| `subscription` | `{ interval: string; times: number; trial_days: number; signup_fee: Money \| null; signup_fee_label: string; } \| null` |  |  |
| `locale` | `string` |  |  |
| `from` | `boolean` | `false` | "From $39.99": the lowest of several prices |
| `variant` | `'inline' \| 'stacked' \| 'large'` |  |  |
| `showSavings` | `boolean` | `false` |  |

Parts (`data-part`): `from`, `interval`, `now`, `savings`, `terms`, `was`.

### ProductCard

`import ProductCard from '@fluent-cart/astro/ProductCard.astro';`

A product tile for a grid: image, title, price and rating, linked to the product page.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `href` | `string` | ``/products/${product.slug}`` |  |
| `headingLevel` | `2 \| 3 \| 4` | `3` | Heading level of the title, to fit the page outline |
| `loading` | `'lazy' \| 'eager'` | `'lazy'` |  |
| `sizes` | `string` | `'(min-width: 72rem) 17rem` |  |
| `variant` | `'standard' \| 'minimal' \| 'overlay' \| 'horizontal' \| 'compact' \| 'editorial' \| 'bordered'` |  | The card's look; omitted is today's standard card |
| `imageRatio` | `'square' \| 'portrait' \| 'landscape'` |  |  |
| `showRating` | `boolean` | `true` | The star rating, when the product has reviews (default true) |
| `showSwatches` | `boolean` | `false` | Variant pictures as small round chips under the price (up to 5, then +N), when the variants have their own images |
| `quickAdd` | `boolean` | `false` | An Add to cart button for a single-variant product; a product with options gets "Choose options" (a link to its page) |

Parts (`data-part`): `body`, `excerpt`, `flag`, `link`, `media`, `meta`, `more`, `price`, `quick-add`, `rating`, `swatches`, `title`.

### ProductDescription

`import ProductDescription from '@fluent-cart/astro/ProductDescription.astro';`

A product's long description, full width below the gallery and buy box. The HTML comes from the product editor in WordPress; theme.css styles its headings, lists, links, images and tables through the tokens.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `title` | `string` | `'Description'` |  |

Parts (`data-part`): `body`, `title`.

### ProductGallery

`import ProductGallery from '@fluent-cart/astro/ProductGallery.astro';`

Product images: a main image and a column of thumbnails.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `selectedId` | `number \| null` |  |  |
| `sizes` | `string` | `'(min-width: 55rem) 36rem` |  |
| `variant` | `'thumbs-left' \| 'thumbs-below' \| 'grid-2col' \| 'stacked' \| 'slider'` |  |  |

Parts (`data-part`): `main`, `placeholder`, `thumb`, `thumbs`, `track`.

### ProductGrid

`import ProductGrid from '@fluent-cart/astro/ProductGrid.astro';`

A grid of ProductCards, with an empty state and skeleton cards.

| Prop | Type | Default | Note |
|---|---|---|---|
| `products` (required) | `any[]` |  |  |
| `loading` | `number` | `0` | Number of skeleton cards to show in place of products |
| `emptyText` | `string` | `'No products in this collection.'` |  |
| `headingLevel` | `2 \| 3 \| 4` |  |  |
| `href` | `(product: any) => string` |  |  |
| `listName` | `string` | `'Products'` | The list's name and id in analytics (view_item_list, select_item) |
| `listId` | `string` |  |  |
| `variant` | `'grid' \| 'carousel' \| 'list' \| 'bento' \| 'staggered'` |  | The grid's layout; omitted is today's grid |
| `columns` | `2 \| 3 \| 4 \| 5` |  |  |
| `card` | `{ variant?: string; imageRatio?: string; showRating?: boolean }` | `{}` | Options for every card |

Slots: `empty`.

Parts (`data-part`): `controls`, `empty`, `item`, `skeleton`.

### ProductInfo

`import ProductInfo from '@fluent-cart/astro/ProductInfo.astro';`

The buy box of a product page: collections, title, rating, price, short description, variant chips, stock, quantity and <fct-add-to-cart>. The long description goes in <ProductDescription>, below.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `selectedId` | `number \| null` |  |  |
| `reviewsHref` | `string` | `'#reviews'` |  |
| `locale` | `string` |  |  |
| `swatches` | `boolean` | `false` | Variant chips with each variant's own picture (VariantPicker swatches) |
| `variant` | `'stacked' \| 'compact' \| 'side-panel'` |  |  |
| `picker` | `'chips' \| 'swatches' \| 'image-chips' \| 'select' \| 'plans'` |  |  |
| `priceVariant` | `'inline' \| 'stacked' \| 'large'` |  |  |
| `showSavings` | `boolean` | `false` |  |
| `headingLevel` | `1 \| 2 \| 3` | `1` | The title's level (default 1); 2 when a page shows more than one buy box |
| `pickerName` | `string` |  | The variant radio group's name, when a page has two pickers of the same product |
| `pickerLabel` | `string` |  | The variant list's legend ("Colour", "Size"…); default "Option" ("Plan" for plans). Options products name each option themselves |
| `stickyBar` | `boolean` | `true` | The phone's sticky buy bar (default true); off where a page shows several buy boxes |

Slots: `default`.

Parts (`data-part`): `add`, `buy`, `excerpt`, `eyebrow`, `head`, `now`, `price`, `quantity`, `rating`, `sticky-add`, `sticky-buy`, `sticky-price`, `sticky-title`, `stock`, `title`.

### ProductSchema

`import ProductSchema from '@fluent-cart/astro/ProductSchema.astro';`

Structured data for a product page: schema.org Product (with its offers and, when it has reviews, its rating) and, with `crumbs`, a BreadcrumbList.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `url` (required) | `string` |  | The product page's full URL on this site |
| `crumbs` | `{ name: string; url?: string }[]` |  |  |

### Receipt

`import Receipt from '@fluent-cart/astro/Receipt.astro';`

The order receipt, read in the browser from ?order=…&token=… in the page URL.

| Prop | Type | Default | Note |
|---|---|---|---|
| `accountUrl` | `string` |  |  |

### RelatedProducts

`import RelatedProducts from '@fluent-cart/astro/RelatedProducts.astro';`

"You may also like" under a product: products from the same collections first, then from the rest of the catalog; never the product itself or a sold-out one. Built from the catalog you pass in, so it makes no API call.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `products` (required) | `any[]` |  | The catalog to choose from |
| `limit` | `number` | `4` |  |
| `title` | `string` | `'You may also like'` |  |
| `href` | `(product: any) => string` |  |  |

Parts (`data-part`): `title`.

### Reviews

`import Reviews from '@fluent-cart/astro/Reviews.astro';`

A product's rating summary and its reviews. The summary is built from the product's rating; the list loads in the browser, so a newly approved review shows without a rebuild.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `perPage` | `number` | `5` |  |
| `title` | `string` | `'Reviews'` |  |

Parts (`data-part`): `average`, `count`, `list`, `list-wrap`, `more`, `stars`, `status`, `summary`, `title`.

### SearchBox

`import SearchBox from '@fluent-cart/astro/SearchBox.astro';`

Product search: a form that submits to the search page and, with JavaScript, shows live results as the shopper types (<fct-search>, the ARIA combobox).

| Prop | Type | Default | Note |
|---|---|---|---|
| `searchUrl` | `string` | `'/search'` | The search results page |
| `productUrl` | `string` | `'/products/{slug}'` | A product page; {slug} is replaced |
| `placeholder` | `string` | `'Search products'` |  |
| `limit` | `number` | `6` | Results in the dropdown |
| `collapsible` | `boolean` | `false` |  |
| `dialog` | `boolean` | `false` | A modal search panel opened by an icon (see above) |
| `value` | `string` | `''` | The current query, e.g. on the search page |
| `popular` | `string[]` | `[]` | dialog: searches offered before typing, and when nothing matches |
| `links` | `Link[]` | `[]` | dialog: links shown before typing, e.g. the top collections |
| `linksTitle` | `string` | `'Collections'` |  |
| `featured` | `Product[]` | `[]` | dialog: products shown before typing (up to 4) |
| `featuredTitle` | `string` | `'Featured'` |  |
| `suggestions` | `(Link & { group: string })[]` | `[]` | dialog: pages matched by name as the shopper types, grouped by group (e.g. Collections, Journal) |

Parts (`data-part`): `body`, `chip`, `chips`, `clear`, `clear-recent`, `close`, `dialog`, `featured`, `form`, `icon`, `input`, `links`, `panel`, `popular`, `price`, `product`, `recent`, `results`, `sheet`, `skeleton`, `start`, `status`, `suggestions`, `thumb`, `title`, `toggle`.

### SignIn

`import SignIn from '@fluent-cart/astro/SignIn.astro';`

Customer sign-in by emailed code. After sign-in the shopper goes to `redirect`.

| Prop | Type | Default | Note |
|---|---|---|---|
| `redirect` | `string` |  |  |

Parts (`data-part`): `email`, `status`, `submit`.

### StoreFooter

`import StoreFooter from '@fluent-cart/astro/StoreFooter.astro';`

The site footer: store name, link columns and a small print line.

| Prop | Type | Default | Note |
|---|---|---|---|
| `name` | `string` | `info?.store.name \|\| 'Store'` |  |
| `logo` | `{ src: string; width: number; height: number; alt?: string } \| null` |  | A logo with its size, shown instead of the name (no layout shift; CSS height 28px, --fct-footer-logo-height) |
| `tagline` | `string` |  |  |
| `columns` | `{ title: string; links: { href: string; label: string }[] }[]` | `[ { title: 'Shop', links: [{ href: '/products', label: 'All products' }, { href: '/checkout', label: 'Checkout' }] }, { title: 'Account', links: [{ href: '/account/sign-in', label: 'Sign in' }, { href: '/account/orders', label: 'Orders' }] }, ]` |  |
| `smallPrint` | `string` | ``© ${new Date().getFullYear()} ${name}`` |  |
| `variant` | `'columns' \| 'compact' \| 'newsletter'` |  |  |
| `newsletter` | `{ action: string; title?: string; text?: string; button?: string }` |  | The newsletter variant's form: it posts to your mailing tool's action |

Slots: `default`.

Parts (`data-part`): `brand`, `column`, `inner`, `links`, `logo`, `signup`, `small-print`.

### StoreHeader

`import StoreHeader from '@fluent-cart/astro/StoreHeader.astro';`

The site header: logo (or the store name), main links, the customer menu and the cart badge. The store name and logo come from GET /storefront/store at build time; pass `name` or `logo` to override them.

| Prop | Type | Default | Note |
|---|---|---|---|
| `name` | `string` | `info?.store.name \|\| 'Store'` |  |
| `logo` | `string \| null` | `info?.store.logo ?? null` |  |
| `homeHref` | `string` | `'/'` |  |
| `links` | `{ href: string; label: string }[]` | `[ { href: '/products', label: 'Shop' }, { href: '/account', label: 'Account' }, ]` |  |
| `signInUrl` | `string` | `'/account/sign-in'` |  |
| `searchUrl` | `string \| false` | `'/search'` | The search page for the header's search icon; false for no search |
| `variant` | `'logo-left' \| 'logo-centered' \| 'minimal'` |  |  |

Slots: `cart`.

Parts (`data-part`): `actions`, `brand`, `button`, `count`, `inner`, `logo`, `name`, `nav`.

### Testimonials

`import Testimonials from '@fluent-cart/astro/Testimonials.astro';`

Customer quotes.

| Prop | Type | Default | Note |
|---|---|---|---|
| `items` (required) | `{ quote: string; name: string; role?: string; rating?: number; verified?: boolean }[]` |  | verified: true only for a quote from a real, checked purchase |
| `variant` | `'cards' \| 'slider'` |  |  |
| `title` | `string` |  |  |
| `headingLevel` | `2 \| 3` | `2` |  |
| `id` | `string` | `'fct-testimonials'` | For the slider's buttons; unique per page |

Parts (`data-part`): `author`, `controls`, `head`, `item`, `list`, `quote`, `rating`, `title`, `verified`.

### USPStrip

`import USPStrip from '@fluent-cart/astro/USPStrip.astro';`

A row of short promises with an icon each: shipping, returns, secure payment…

| Prop | Type | Default | Note |
|---|---|---|---|
| `items` (required) | `{ icon?: string; title: string; text?: string }[]` |  |  |
| `variant` | `'row' \| 'cards' \| 'centered'` |  |  |
| `label` | `string` | `'Why shop with us'` |  |

Parts (`data-part`): `copy`, `icon`, `item`, `text`, `title`.

### VariantCompare

`import VariantCompare from '@fluent-cart/astro/VariantCompare.astro';`

The product's variants side by side: price (with the old price on a sale), billing, and stock. For a buyer weighing plans or sizes.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `locale` | `string` |  |  |
| `caption` | `string` | ``Compare ${product.title} options`` |  |

### VariantPicker

`import VariantPicker from '@fluent-cart/astro/VariantPicker.astro';`

Variant chips as native radio buttons. A sold-out variant is shown but disabled. A subscription variant shows its billing interval under its title.

| Prop | Type | Default | Note |
|---|---|---|---|
| `product` (required) | `any` |  |  |
| `selectedId` | `number \| null` | `product.default_variant_id` |  |
| `label` | `string` | `'Option'` |  |
| `locale` | `string` |  |  |
| `swatches` | `boolean` | `false` | Show each variant's own picture in its chip |
| `variant` | `'chips' \| 'swatches' \| 'image-chips' \| 'select' \| 'plans'` |  |  |
| `name` | `string` |  |  |

Parts (`data-part`): `label`, `option`, `option-group`, `option-note`, `option-price`, `option-savings`, `option-swatch`, `option-terms`, `option-title`, `options`, `select`, `variants`.

## Elements (browser)

| Tags | Import | Attributes read | Events |
|---|---|---|---|
| `<fct-account-dashboard>` `<fct-account-profile>` `<fct-account-addresses>` `<fct-account-orders>` `<fct-account-order>` `<fct-account-downloads>` `<fct-account-subscriptions>` `<fct-account-subscription>` `<fct-account-licenses>` | (loaded by its component; elements/src/elements/account.js) | `heading-level` `sign-in-url` |  |
| `<fct-checkout>` `<fct-order-summary>` `<fct-order-summary-toggle>` `<fct-checkout-pay>` | (loaded by its component; elements/src/elements/checkout.js) | `coupon` `heading` `hide-label` `label-style` `layout` `payment-view` `preload-gateway` `receipt-url` `show-label` `sign-in-url` |  |
| `<fct-customer-menu>` | (loaded by its component; elements/src/elements/customer-menu.js) | `sign-in-url` |  |
| `<fct-add-to-cart>` `<fct-cart>` `<fct-coupon>` `<fct-cart-badge>` | `@fluent-cart/elements` | `checkout-url` `data-fct-product` `quantity` `toggle-label` `variation-id` |  |
| `<fct-receipt>` | (loaded by its component; elements/src/elements/receipt.js) | `account-url` `continue-url` |  |
| `<fct-search>` | (loaded by its component; elements/src/elements/search.js) | `data-href` `data-query` `limit` `min-chars` `product-url` `search-url` |  |
| `<fct-sign-in>` | (loaded by its component; elements/src/elements/sign-in.js) | `account-url` `redirect` | `fct-signed-in` |

## Tokens

Set them on `:root` or on one element. What each colours: the kit README, "Theme".

`--fct-accent` `--fct-accent-contrast` `--fct-border` `--fct-code-box` `--fct-code-gap` `--fct-danger` `--fct-danger-soft` `--fct-divider` `--fct-font` `--fct-image-glyph` `--fct-info` `--fct-info-soft` `--fct-media-bg` `--fct-media-glyph` `--fct-overlay` `--fct-radius` `--fct-radius-lg` `--fct-sale` `--fct-section-gap` `--fct-shadow` `--fct-shadow-lg` `--fct-star` `--fct-success` `--fct-success-soft` `--fct-surface` `--fct-surface-2` `--fct-text` `--fct-text-muted` `--fct-warning-soft`
