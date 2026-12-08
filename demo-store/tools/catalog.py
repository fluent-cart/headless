"""Tidewell demo catalog: the single source for products, copy, prices and the image plan.

Each product lists its images. An image is either a base shot (prompt) or a variant of
another image of the same product (ref + change), so colour variants keep the same framing.
"""

STYLE = (
    "High-end editorial product photograph for a coastal slow-living brand catalogue. "
    "Shot on a warm sand-coloured seamless paper backdrop (#EFE8DC), soft natural window light from the upper left, "
    "a gentle soft shadow, subtle film grain, muted natural colour grade. Minimal styling, generous negative space, "
    "product centred. Photorealistic. No text, no letters, no logos, no labels, no watermark, no people."
)
DETAIL = (
    "Close-up detail photograph, shallow depth of field, soft natural window light, warm muted colour grade, "
    "subtle film grain. Photorealistic. No text, no logos, no people."
)
RECOLOUR = (
    "Recolour only the {thing} in the reference photo to {colour}. The backdrop must stay the same warm sand colour (#EFE8DC). Keep everything else identical: the same object, shape, "
    "folds, framing, camera angle, backdrop, light, shadow and props. Photorealistic. No text, no logos."
)

COLOURS = {
    'sand': 'a natural sand beige linen (#D8CBB5)',
    'sea-glass': 'a soft sea-glass green (#8FB3A8)',
    'ink': 'a deep ink navy (#2B3440)',
    'clay': 'a warm terracotta clay (#C0754C)',
    'stone': 'a pale stone grey (#C9C5BC)',
    'oat': 'a warm oatmeal (#D9CDB8)',
    'sea': 'a muted sea blue-green (#4F7F82)',
}

SHIPPING = '<h3>Shipping</h3><p>Flat $6 shipping on every order.</p>'


def colour_images(slug, thing, base_prompt, colours, extra=None):
    """A base shot in the first colour, the others recoloured from it, then optional extra shots."""
    first = colours[0]
    imgs = [{'file': f'{slug}-{first}', 'prompt': base_prompt, 'key': first}]
    for c in colours[1:]:
        imgs.append({'file': f'{slug}-{c}', 'ref': f'{slug}-{first}', 'prompt': RECOLOUR.format(thing=thing, colour=COLOURS[c]), 'key': c})
    for i, p in enumerate(extra or [], 1):
        imgs.append({'file': f'{slug}-detail-{i}', 'prompt': p, 'ref': f'{slug}-{first}'})
    return imgs


PRODUCTS = [
    # --- Linen wear: colour x size (advanced variations)
    {
        'slug': 'harbour-linen-shirt', 'title': 'Harbour Linen Shirt', 'collections': ['Linen Wear'],
        'excerpt': 'A relaxed, garment-washed linen shirt that softens with every wear.',
        'body': '<p>Cut from heavyweight European flax and garment-washed for a lived-in feel from day one. A relaxed fit, a single chest pocket and mother-of-pearl buttons.</p><h3>Details</h3><ul><li>100% European flax linen, 185 gsm</li><li>Garment-washed, so it will not shrink further</li><li>Real mother-of-pearl buttons</li></ul><h3>Fit &amp; care</h3><p>Relaxed fit; take your usual size. Machine wash cool, line dry, wear creased.</p>' + SHIPPING,
        'price': 6800, 'compare': 8500, 'colours': ['sand', 'sea-glass', 'ink', 'clay'], 'sizes': ['S', 'M', 'L', 'XL'],
        'images': colour_images('harbour-linen-shirt', 'shirt',
            "A men's relaxed-fit long-sleeve linen button-up shirt in a natural sand colour, neatly folded with the collar visible and one sleeve casually laid out, with a small sprig of dried beach grass beside it. " + STYLE,
            ['sand', 'sea-glass', 'ink', 'clay'],
            ['Close-up of the collar and mother-of-pearl buttons of a sand linen shirt, showing the slubby linen weave. ' + DETAIL]),
    },
    {
        'slug': 'shoreline-linen-dress', 'title': 'Shoreline Linen Dress', 'collections': ['Linen Wear'],
        'excerpt': 'An easy midi dress with tie straps and deep pockets, made for long summer days.',
        'body': '<p>A breezy midi dress in washed linen with adjustable tie straps, a smocked back and two deep side pockets.</p><h3>Details</h3><ul><li>100% washed linen</li><li>Adjustable tie straps and smocked back</li><li>Deep side pockets</li></ul><h3>Fit &amp; care</h3><p>Relaxed through the body, midi length. Machine wash cool, line dry.</p>' + SHIPPING,
        'price': 9800, 'colours': ['sand', 'sea', 'clay'], 'sizes': ['XS', 'S', 'M', 'L'],
        'images': colour_images('shoreline-linen-dress', 'dress',
            'A sleeveless linen midi dress with thin tie straps in a natural sand colour, hanging on a simple wooden hanger against the backdrop, softly creased. ' + STYLE,
            ['sand', 'sea', 'clay'],
            ['Close-up of the tie strap knot and smocked back of a sand linen dress. ' + DETAIL]),
    },
    {
        'slug': 'driftwood-linen-trousers', 'title': 'Driftwood Linen Trousers', 'collections': ['Linen Wear'],
        'excerpt': 'Drawstring linen trousers with a straight, easy leg.',
        'body': '<p>Our everyday summer trouser: an elasticated drawstring waist, a straight leg and a soft washed finish.</p><h3>Details</h3><ul><li>100% washed linen</li><li>Elasticated waist with drawcord</li><li>Two side pockets, one back pocket</li></ul><h3>Fit &amp; care</h3><p>Straight, relaxed leg. Machine wash cool, line dry.</p>' + SHIPPING,
        'price': 7800, 'colours': ['sand', 'ink'], 'sizes': ['S', 'M', 'L', 'XL'],
        'images': colour_images('driftwood-linen-trousers', 'trousers',
            'A pair of drawstring linen trousers in a natural sand colour, folded neatly in half with the drawcord visible, flat lay. ' + STYLE,
            ['sand', 'ink']),
    },
    {
        'slug': 'breeze-linen-overshirt', 'title': 'Breeze Linen Overshirt', 'collections': ['Linen Wear'],
        'excerpt': 'A boxy overshirt in heavier linen for cool evenings by the water.',
        'body': '<p>A heavier linen-cotton twill cut into a boxy overshirt with two patch pockets. Wear it open over a tee or buttoned up when the wind comes in.</p><h3>Details</h3><ul><li>55% linen, 45% cotton twill, 260 gsm</li><li>Two patch pockets with flaps</li><li>Corozo buttons</li></ul><h3>Fit &amp; care</h3><p>Boxy fit; size down for a closer fit. Machine wash cool.</p>' + SHIPPING,
        'price': 8800, 'colours': ['stone', 'sea'], 'sizes': ['S', 'M', 'L', 'XL'],
        'images': colour_images('breeze-linen-overshirt', 'overshirt',
            'A boxy linen-cotton overshirt with two flap chest pockets in a pale stone grey, laid flat and slightly open, sleeves folded inward. ' + STYLE,
            ['stone', 'sea']),
    },
    # --- Accessories: simple colour variations
    {
        'slug': 'linen-bucket-hat', 'title': 'Linen Bucket Hat', 'collections': ['Accessories'],
        'excerpt': 'A soft, packable bucket hat that folds into any bag.',
        'body': '<p>A soft bucket hat in washed linen with a stitched brim. It packs flat and pops back into shape.</p><h3>Details</h3><ul><li>100% washed linen, cotton lining</li><li>One size, 58 cm</li></ul>' + SHIPPING,
        'price': 3400, 'colours': ['sand', 'ink'],
        'images': colour_images('linen-bucket-hat', 'bucket hat',
            'A soft washed linen bucket hat with a stitched brim in a natural sand colour, resting at a slight angle. ' + STYLE, ['sand', 'ink']),
    },
    {
        'slug': 'canvas-market-tote', 'title': 'Canvas Market Tote', 'collections': ['Accessories'],
        'excerpt': 'A sturdy canvas tote for the market, the beach and everything between.',
        'body': '<p>Heavy cotton canvas with long leather-trimmed handles and an inside pocket.</p><h3>Details</h3><ul><li>16 oz organic cotton canvas</li><li>Vegetable-tanned leather trims</li><li>45 x 38 x 15 cm</li></ul>' + SHIPPING,
        'price': 3600, 'colours': ['oat', 'ink'],
        'images': colour_images('canvas-market-tote', 'tote bag',
            'A heavy natural oat cotton canvas tote bag with long leather-trimmed handles, standing upright, a baguette and a bunch of dried flowers peeking out of the top. ' + STYLE, ['oat', 'ink']),
    },
    # --- Home
    {
        'slug': 'salt-turkish-towel', 'title': 'Salt Turkish Towel', 'collections': ['Homeware'],
        'excerpt': 'A light, fast-drying cotton towel for the beach and the bath.',
        'body': '<p>Woven on traditional looms from long-staple cotton: light to carry, quick to dry and softer with every wash. Finished with hand-knotted tassels.</p><h3>Details</h3><ul><li>100% Turkish cotton</li><li>100 x 180 cm</li><li>Hand-knotted tassels</li></ul>' + SHIPPING,
        'price': 3800, 'colours': ['sand', 'sea', 'clay'],
        'images': colour_images('salt-turkish-towel', 'striped towel',
            'A Turkish cotton peshtemal towel with thin stripes in sand and cream, folded in a neat stack of three folds with hand-knotted tassels hanging over the front edge. ' + STYLE,
            ['sand', 'sea', 'clay'],
            ['Close-up of hand-knotted tassels and the flat woven stripes of a cotton Turkish towel. ' + DETAIL]),
    },
    {
        'slug': 'dune-waffle-towel-set', 'title': 'Dune Waffle Towel Set', 'collections': ['Homeware'],
        'excerpt': 'Two bath towels and two hand towels in a deep cotton waffle.',
        'body': '<p>A deep waffle weave that dries fast and gets softer over time. The set holds two bath towels and two hand towels.</p><h3>Details</h3><ul><li>100% long-staple cotton waffle</li><li>Bath: 70 x 140 cm; hand: 50 x 90 cm</li></ul>' + SHIPPING,
        'price': 5400,
        'images': [
            {'file': 'dune-waffle-towel-set', 'prompt': 'A neat stack of four cream cotton waffle-weave towels, two large and two small, tied with a thin linen ribbon. ' + STYLE},
            {'file': 'dune-waffle-towel-set-detail-1', 'prompt': 'Macro close-up of a cream cotton waffle-weave towel texture. ' + DETAIL},
        ],
    },
    {
        'slug': 'harbour-throw', 'title': 'Harbour Throw', 'collections': ['Homeware'],
        'excerpt': 'A chunky woven throw for the sofa, the bed or the deck.',
        'body': '<p>A generous throw in a chunky cotton-wool weave with a fringed edge.</p><h3>Details</h3><ul><li>70% cotton, 30% wool</li><li>130 x 170 cm</li></ul>' + SHIPPING,
        'price': 12000, 'compare': 14000, 'colours': ['oat', 'sea'],
        'images': colour_images('harbour-throw', 'throw blanket',
            'A chunky woven cotton-wool throw blanket in warm oatmeal with a fringed edge, loosely folded and draped. ' + STYLE, ['oat', 'sea']),
    },
    {
        'slug': 'linen-cushion-cover', 'title': 'Linen Cushion Cover', 'collections': ['Homeware'],
        'excerpt': 'A stonewashed linen cover with a hidden zip.',
        'body': '<p>Stonewashed linen with a hidden zip. Fits a 50 x 50 cm insert (not included).</p>' + SHIPPING,
        'price': 4200, 'colours': ['sand', 'sea-glass', 'clay'],
        'images': colour_images('linen-cushion-cover', 'cushion',
            'A plump square stonewashed linen cushion in natural sand, slightly creased, standing upright. ' + STYLE, ['sand', 'sea-glass', 'clay']),
    },
    {
        'slug': 'low-tide-candle', 'title': 'Low Tide Candle', 'collections': ['Homeware', 'Gifts'],
        'excerpt': 'A hand-poured soy candle in a stoneware vessel.',
        'body': '<p>Hand-poured in small batches with a cotton wick in a reusable stoneware vessel. About 45 hours of burn time.</p><h3>Scents</h3><ul><li><strong>Low Tide</strong>: sea salt, driftwood, a little sage</li><li><strong>Fig Leaf</strong>: green fig, cedar</li><li><strong>Driftwood</strong>: smoke, amber, warm wood</li></ul>' + SHIPPING,
        'price': 3200, 'variant_names': ['Low Tide', 'Fig Leaf', 'Driftwood'],
        'images': [
            {'file': 'low-tide-candle-low-tide', 'key': 'Low Tide', 'prompt': 'A hand-poured soy candle in a matte white stoneware vessel, lit with a soft flame, beside a small piece of driftwood and two pale shells. ' + STYLE},
            {'file': 'low-tide-candle-fig-leaf', 'key': 'Fig Leaf', 'ref': 'low-tide-candle-low-tide', 'prompt': 'The same candle, vessel and framing as the reference, but the vessel is a soft sage green glaze and the props are two green fig leaves instead of the driftwood and shells. Same light and backdrop. Photorealistic. No text, no logos.'},
            {'file': 'low-tide-candle-driftwood', 'key': 'Driftwood', 'ref': 'low-tide-candle-low-tide', 'prompt': 'The same candle, vessel and framing as the reference, but the vessel is a warm brown speckled glaze and the only prop is a larger piece of bleached driftwood. Same light and backdrop. Photorealistic. No text, no logos.'},
        ],
    },
    {
        'slug': 'sea-salt-soap-trio', 'title': 'Sea Salt Soap Trio', 'collections': ['Homeware', 'Gifts'],
        'excerpt': 'Three cold-process soaps with sea salt and olive oil.',
        'body': '<p>Three cold-process bars made with olive oil and sea salt: Seaweed, Oat &amp; Honey, and Rosemary.</p>' + SHIPPING,
        'price': 2400,
        'images': [{'file': 'sea-salt-soap-trio', 'prompt': 'Three handmade cold-process soap bars in pale green, cream and soft grey, stacked loosely and tied with natural twine, on a small slatted wooden soap dish. ' + STYLE}],
    },
    # --- Ceramics
    {
        'slug': 'tide-mug', 'title': 'Tide Mug', 'collections': ['Ceramics'],
        'excerpt': 'A hand-thrown stoneware mug with a reactive glaze. No two are alike.',
        'body': '<p>Thrown by hand in a small studio. The reactive glaze pools and breaks over the rim, so every mug is a little different. Holds 350 ml.</p><h3>Care</h3><p>Dishwasher and microwave safe.</p>' + SHIPPING,
        'price': 2800, 'colours': ['sea', 'sand', 'ink'],
        'images': colour_images('tide-mug', 'glazed mug',
            'A hand-thrown stoneware mug with a sea blue-green reactive glaze that breaks to raw speckled clay at the rim and base, filled with black coffee, a little steam. ' + STYLE,
            ['sea', 'sand', 'ink'],
            ['Close-up of a reactive glaze pooling and breaking over the rim of a hand-thrown stoneware mug. ' + DETAIL]),
    },
    {
        'slug': 'pebble-bowl-set', 'title': 'Pebble Bowl Set', 'collections': ['Ceramics'],
        'excerpt': 'Four nesting stoneware bowls in soft, mismatched glazes.',
        'body': '<p>Four nesting bowls for breakfast, salads and everything between, each in a different soft glaze.</p><h3>Details</h3><ul><li>Stoneware, 12 to 18 cm</li><li>Dishwasher safe</li></ul>' + SHIPPING,
        'price': 6400,
        'images': [
            {'file': 'pebble-bowl-set', 'prompt': 'Four hand-thrown stoneware bowls of different sizes nested in a loose stack, each in a different soft glaze: cream, sea-glass green, sand and pale blue-grey. ' + STYLE},
            {'file': 'pebble-bowl-set-detail-1', 'ref': 'pebble-bowl-set', 'prompt': 'The same four bowls as the reference, now laid out side by side in a row, one holding a few lemons. Same light and backdrop. Photorealistic. No text, no logos.'},
        ],
    },
    {
        'slug': 'shell-vase', 'title': 'Shell Vase', 'collections': ['Ceramics', 'Gifts'],
        'excerpt': 'A ribbed stoneware vase inspired by scallop shells.',
        'body': '<p>A ribbed stoneware vase in a matte chalk glaze. Watertight, for fresh or dried stems.</p>' + SHIPPING,
        'price': 4600, 'variant_names': ['Small', 'Large'], 'variant_prices': [4600, 6800],
        'images': [
            {'file': 'shell-vase-small', 'key': 'Small', 'prompt': 'A small ribbed stoneware bud vase in a matte chalk-white glaze, inspired by a scallop shell, holding a single stem of dried sea lavender. ' + STYLE},
            {'file': 'shell-vase-large', 'key': 'Large', 'ref': 'shell-vase-small', 'prompt': 'The same ribbed matte chalk-white vase design as the reference, but taller and larger, holding a loose bunch of dried pampas and sea lavender. Same light and backdrop. Photorealistic. No text, no logos.'},
        ],
    },
    {
        'slug': 'saltglaze-pour-over', 'title': 'Saltglaze Pour-Over', 'collections': ['Ceramics', 'Coffee'],
        'excerpt': 'A stoneware pour-over dripper for slow mornings.',
        'body': '<p>A single-cup stoneware dripper with a salt-glaze finish. Fits standard #2 filters.</p>' + SHIPPING,
        'price': 3600,
        'images': [{'file': 'saltglaze-pour-over', 'prompt': 'A speckled stoneware pour-over coffee dripper with a paper filter, sitting on top of a matching cup, a small pile of coffee beans beside it. ' + STYLE}],
    },
    # --- Coffee
    {
        'slug': 'morning-tide-coffee', 'title': 'Morning Tide Coffee', 'collections': ['Coffee'],
        'excerpt': 'Our house blend: chocolate, toasted almond and a bright citrus finish.',
        'body': '<p>A medium roast of Brazilian and Ethiopian beans, roasted weekly in small batches. 250 g.</p><h3>Tasting notes</h3><p>Milk chocolate, toasted almond, orange zest.</p>' + SHIPPING,
        'price': 1800, 'variant_names': ['Whole bean', 'Ground for filter', 'Ground for espresso'],
        'images': [
            {'file': 'morning-tide-coffee', 'key': 'Whole bean', 'prompt': 'A plain kraft-paper coffee bag with a folded top and a blank cream sticker, standing upright, a small ceramic scoop of whole coffee beans in front. ' + STYLE},
            {'file': 'morning-tide-coffee-ground', 'key': 'Ground for filter', 'ref': 'morning-tide-coffee', 'prompt': 'The same coffee bag and framing as the reference, but the scoop in front holds medium-ground coffee instead of whole beans. Same light and backdrop. Photorealistic. No text, no logos.'},
        ],
    },
    {
        'slug': 'morning-tide-coffee-club', 'title': 'Morning Tide Coffee Club', 'collections': ['Coffee', 'Subscriptions'],
        'excerpt': 'Fresh-roasted coffee at your door every month. Cancel any time.',
        'body': '<p>Two 250 g bags of fresh-roasted coffee each month: our house blend and a rotating single origin. Cancel any time from your account.</p><h3>How it works</h3><ul><li>Roasted and shipped in the first week of each month</li><li>Free shipping on every box</li><li>Manage it from your account</li></ul>',
        'free_shipping': True,
        'subscription': [
            {'name': 'Monthly', 'price': 3200, 'interval': 'monthly'},
            {'name': 'Every 3 months', 'price': 8600, 'interval': 'quarterly', 'compare': 9600},
        ],
        'images': [
            {'file': 'morning-tide-coffee-club', 'prompt': 'A shallow kraft-paper gift box with the lid off, holding two plain kraft coffee bags with blank cream stickers, wrapped in thin tissue paper with a sprig of dried eucalyptus. ' + STYLE},
            {'file': 'morning-tide-coffee-club-detail-1', 'prompt': 'A hand pouring water from a gooseneck kettle into a stoneware pour-over dripper on a cup, morning light on a wooden table by a window, sea faintly visible outside. ' + DETAIL.replace('no people', 'only a hand')},
        ],
    },
    # --- Gifts: bundle
    {
        'slug': 'weekend-by-the-sea-bundle', 'title': 'Weekend by the Sea Bundle', 'collections': ['Gifts'],
        'excerpt': 'A Tide Mug, a Salt Turkish Towel, a bag of coffee and a Low Tide candle, gift-wrapped.',
        'body': '<p>Everything for a slow weekend: a Tide Mug, a Salt Turkish Towel, a bag of Morning Tide Coffee and a Low Tide Candle. Gift-wrapped with a handwritten note.</p>' + SHIPPING,
        'price': 11900, 'compare': 13800, 'bundle': ['tide-mug', 'salt-turkish-towel', 'morning-tide-coffee', 'low-tide-candle'],
        'images': [{'file': 'weekend-by-the-sea-bundle', 'prompt': 'A curated gift set arranged together: a hand-thrown sea-green glazed stoneware mug, a folded sand-striped Turkish towel with tassels, a plain kraft coffee bag and a white stoneware candle, with a sprig of dried beach grass and a blank folded cream card tied with twine. ' + STYLE}],
    },
    # --- Digital
    {
        'slug': 'tidewell-kitchen-recipe-book', 'title': 'Tidewell Kitchen: Recipe Book', 'collections': ['Digital'],
        'excerpt': '32 simple coastal recipes as a beautifully laid-out PDF.',
        'body': '<p>Thirty-two simple recipes for long lunches and slow evenings: grilled fish, salads, breads and a few good desserts. A 64-page PDF to read on any screen or print at home.</p><h3>What you get</h3><ul><li>A 64-page PDF (A4 and US Letter)</li><li>Instant download after checkout</li></ul>',
        'price': 1500, 'digital': True,
        'images': [
            {'file': 'tidewell-kitchen-recipe-book', 'prompt': 'An open recipe book lying on a linen tablecloth, showing a full-page food photo of a grilled fish with lemons and herbs on one page and a blank cream page on the other (no readable text), a small bowl of olives beside it. ' + STYLE.replace('No text, no letters, ', 'No readable text, no letters, ')},
        ],
    },
    {
        'slug': 'coastal-light-presets', 'title': 'Coastal Light Presets', 'collections': ['Digital'],
        'excerpt': 'Twelve photo presets for soft, sunlit seaside photos.',
        'body': '<p>Twelve presets for Lightroom (desktop and mobile) that give your photos the soft, sunlit look of our catalogue.</p><h3>What you get</h3><ul><li>12 presets in .xmp and .dng</li><li>A short install guide</li><li>Instant download after checkout</li></ul>',
        'price': 1900, 'digital': True,
        'images': [
            {'file': 'coastal-light-presets', 'prompt': 'A seaside photograph of a quiet beach with soft pastel morning light, gentle waves and a lone wooden lifeguard hut, warm muted film colour grade. Photorealistic. No text, no logos, no people.'},
        ],
    },
]


# Sample reviews: demo data, signed "Sample reviewer" and never marked as a verified purchase.
REVIEWS = [
    ('harbour-linen-shirt', 5, 'Softer every wash', 'Arrived already soft and gets better each time. The sea glass colour is lovely in real light.'),
    ('harbour-linen-shirt', 4, 'Relaxed fit', 'Roomy in a good way. I took my usual size and it is perfect for summer evenings.'),
    ('tide-mug', 5, 'My morning mug now', 'Heavy in the hand, keeps coffee warm, and the glaze is beautiful.'),
    ('salt-turkish-towel', 5, 'Beach bag essential', 'Dries in no time and folds small. Much better than a bulky terry towel.'),
    ('shoreline-linen-dress', 5, 'Pockets!', 'Easy to wear all day, and the pockets are deep enough for a phone.'),
    ('morning-tide-coffee-club', 5, 'Great house blend', 'Chocolatey and smooth. The rotating single origin keeps it interesting.'),
    ('pebble-bowl-set', 4, 'Pretty and useful', 'The four glazes look great together. Slightly smaller than I expected, still use them daily.'),
    ('low-tide-candle', 5, 'Smells like the sea', 'Fresh, not sweet. Burns evenly and the vessel is nice to keep.'),
]

COUPON = {'code': 'WELCOME10', 'title': 'Welcome 10% off', 'type': 'percentage', 'amount': 10}
