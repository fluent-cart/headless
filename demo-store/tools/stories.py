"""Rich product descriptions for Tidewell. Each one replaces the product's short body in catalog.py.

Markup: plain HTML the theme styles inside .tf-prose:
  <p class="tf-lead">        an opening paragraph
  <div class="tf-feature">   an image beside text (add tf-feature-reverse to swap sides)
  <ul class="tf-specs">      a list of <li><strong>Label</strong> value</li>
  {img:<file>|<alt>}         an image from ../images; build_seed.py writes the <img> with its real size
"""

SHIP = '<h3>Shipping</h3><p>Flat $6 shipping on every order, packed in recycled paper.</p>'


def feature(img, alt, title, text, reverse=False):
    cls = 'tf-feature tf-feature-reverse' if reverse else 'tf-feature'
    return f'<div class="{cls}">{{img:{img}|{alt}}}<div><h3>{title}</h3><p>{text}</p></div></div>'


def specs(rows):
    return '<ul class="tf-specs">' + ''.join(f'<li><strong>{k}</strong> {v}</li>' for k, v in rows) + '</ul>'


STORIES = {
    'harbour-linen-shirt': (
        '<p class="tf-lead">The shirt we reach for from May to September. Heavyweight European flax, garment-washed until it drapes like an old favourite, and cut with room to breathe.</p>'
        + feature('harbour-linen-shirt-detail-1', 'Collar and mother-of-pearl buttons of the sand linen shirt', 'Small details, done properly',
                  'Real mother-of-pearl buttons, a single chest pocket and a soft collar that sits right, open or buttoned. Every seam is flat-felled, so the shirt survives years of washing.')
        + feature('sheets-by-the-ocean', 'White linen drying on a line by the sea', 'Washed before it reaches you',
                  'We wash each shirt with stones before it ships, so the linen is soft from the first wear and will not shrink further. It creases, and that is the point.', True)
        + '<h3>Details</h3>' + specs([('Fabric', '100% European flax linen, 185 gsm'), ('Fit', 'Relaxed; take your usual size'), ('Buttons', 'Mother-of-pearl'), ('Colours', 'Sand, Sea Glass, Ink, Clay')])
        + '<h3>Care</h3><p>Machine wash cool with similar colours. Line dry and wear it creased, or iron while damp for a sharper look.</p>' + SHIP
    ),
    'shoreline-linen-dress': (
        '<p class="tf-lead">An easy midi dress for long, hot days: light enough for the beach, smart enough for dinner by the water.</p>'
        + feature('shoreline-linen-dress-detail-1', 'Tie straps and smocked back of the linen dress', 'Made to adjust',
                  'Tie straps let you set the neckline, and a smocked back panel moves with you. Two deep side pockets hold a phone and keys.')
        + feature('shoreline-linen-dress-sea', 'The linen dress in sea blue on a wooden hanger', 'Three shore colours',
                  'Natural sand, a muted sea blue and a warm clay, dyed in small batches so each colour stays soft rather than flat.', True)
        + '<h3>Details</h3>' + specs([('Fabric', '100% washed linen'), ('Length', 'Midi, about 118 cm from the shoulder (size S)'), ('Fit', 'Relaxed through the body'), ('Pockets', 'Two deep side pockets')])
        + '<h3>Care</h3><p>Machine wash cool, line dry. Steam out the creases if you like, or leave them.</p>' + SHIP
    ),
    'driftwood-linen-trousers': (
        '<p class="tf-lead">The trousers you will pack for every trip: a drawstring waist, a straight easy leg and linen that keeps you cool.</p>'
        + feature('driftwood-linen-trousers-ink', 'Folded linen trousers in ink navy', 'Dressed up or down',
                  'Wear them with the Harbour shirt for a full linen look, or with a tee and sandals. The ink colour reads smart in the evening.')
        + '<h3>Details</h3>' + specs([('Fabric', '100% washed linen'), ('Waist', 'Elasticated with a cotton drawcord'), ('Pockets', 'Two side, one back'), ('Inseam', '76 cm (size M)')])
        + '<h3>Care</h3><p>Machine wash cool, line dry.</p>' + SHIP
    ),
    'breeze-linen-overshirt': (
        '<p class="tf-lead">A boxy overshirt in heavier linen-cotton twill, for the hour when the sun drops and the wind picks up.</p>'
        + feature('breeze-linen-overshirt-sea', 'The overshirt in sea green, laid flat', 'One layer, many ways',
                  'Wear it open over a tee, buttoned up as a light jacket, or tied around your shoulders. Two flap pockets keep small things safe.')
        + '<h3>Details</h3>' + specs([('Fabric', '55% linen, 45% cotton twill, 260 gsm'), ('Fit', 'Boxy; size down for a closer fit'), ('Buttons', 'Corozo nut')])
        + '<h3>Care</h3><p>Machine wash cool. Tumble dry low or line dry.</p>' + SHIP
    ),
    'linen-bucket-hat': (
        '<p class="tf-lead">A soft bucket hat that folds flat into a tote and pops back into shape when you need shade.</p>'
        + feature('linen-bucket-hat-ink', 'The linen bucket hat in ink', 'Built to be packed',
                  'Washed linen outside, cotton inside, and a stitched brim that holds its shape. One size fits most.')
        + '<h3>Details</h3>' + specs([('Outer', '100% washed linen'), ('Lining', 'Cotton'), ('Size', 'One size, 58 cm')]) + SHIP
    ),
    'canvas-market-tote': (
        '<p class="tf-lead">Our everyday bag: heavy cotton canvas, long leather-trimmed handles and room for the market run or a day at the beach.</p>'
        + feature('beach-picnic', 'A striped beach towel with watermelon slices on the sand', 'Carries a whole day',
                  'It fits a Salt Turkish Towel, a book, lunch and a bottle of water, with an inside pocket for keys. The canvas softens and fades beautifully over time.')
        + '<h3>Details</h3>' + specs([('Canvas', '16 oz organic cotton'), ('Trims', 'Vegetable-tanned leather'), ('Size', '45 x 38 x 15 cm'), ('Handles', 'Long enough to carry on the shoulder')]) + SHIP
    ),
    'salt-turkish-towel': (
        '<p class="tf-lead">Light to carry, quick to dry and softer with every wash. The towel that replaced every bulky terry towel in our house.</p>'
        + feature('salt-turkish-towel-detail-1', 'Hand-knotted tassels of the Turkish towel', 'Woven the old way',
                  'Long-staple cotton woven on traditional looms, finished with hand-knotted tassels. It dries in the time it takes to finish a swim.')
        + feature('towels-by-the-sea', 'Towels drying on a line by the sea', 'Beach, bath or blanket',
                  'Use it as a beach towel, a bath sheet, a picnic blanket or a light throw on a cool evening. It folds small enough for any bag.', True)
        + '<h3>Details</h3>' + specs([('Fabric', '100% Turkish cotton'), ('Size', '100 x 180 cm'), ('Colours', 'Sand, Sea, Clay')])
        + '<h3>Care</h3><p>Machine wash warm. The more you wash it, the softer it gets.</p>' + SHIP
    ),
    'dune-waffle-towel-set': (
        '<p class="tf-lead">A deep waffle weave that dries fast and feels like a good hotel, every day.</p>'
        + feature('dune-waffle-towel-set-detail-1', 'Close-up of the cream waffle weave', 'Why waffle',
                  'The honeycomb weave has more surface than flat terry, so it absorbs well and dries quickly, without the weight.')
        + '<h3>In the set</h3>' + specs([('Bath towels', '2 x 70 x 140 cm'), ('Hand towels', '2 x 50 x 90 cm'), ('Fabric', '100% long-staple cotton')])
        + '<h3>Care</h3><p>Machine wash warm, tumble dry low.</p>' + SHIP
    ),
    'harbour-throw': (
        '<p class="tf-lead">A generous, chunky throw for the sofa, the end of the bed or the deck after sunset.</p>'
        + feature('harbour-throw-sea', 'The throw in sea green, draped', 'Heavy in the best way',
                  'Cotton for softness, a little wool for warmth, and a fringed edge. It is big enough to share.')
        + '<h3>Details</h3>' + specs([('Fabric', '70% cotton, 30% wool'), ('Size', '130 x 170 cm'), ('Colours', 'Oat, Sea')])
        + '<h3>Care</h3><p>Hand wash cool or dry clean. Dry flat.</p>' + SHIP
    ),
    'linen-cushion-cover': (
        '<p class="tf-lead">Stonewashed linen in our shore colours, to soften a sofa or a window seat.</p>'
        + feature('linen-cushion-cover-sea-glass', 'The linen cushion in sea glass green', 'Mix the colours',
                  'Sand, sea glass and clay sit well together. A hidden zip keeps the front clean.')
        + '<h3>Details</h3>' + specs([('Fabric', '100% stonewashed linen'), ('Fits', '50 x 50 cm insert (not included)'), ('Closure', 'Hidden zip')]) + SHIP
    ),
    'low-tide-candle': (
        '<p class="tf-lead">Hand-poured soy wax in a stoneware vessel you will want to keep long after the last burn.</p>'
        + feature('low-tide-candle-fig-leaf', 'The Fig Leaf candle in a sage green vessel', 'Three scents',
                  '<strong>Low Tide</strong>: sea salt, driftwood and a little sage. <strong>Fig Leaf</strong>: green fig and cedar. <strong>Driftwood</strong>: smoke, amber and warm wood.')
        + '<h3>Details</h3>' + specs([('Wax', '100% soy, cotton wick'), ('Burn time', 'About 45 hours'), ('Vessel', 'Reusable stoneware')])
        + '<h3>Care</h3><p>Trim the wick to 5 mm before each burn and let the wax melt to the edge on the first light.</p>' + SHIP
    ),
    'sea-salt-soap-trio': (
        '<p class="tf-lead">Three cold-process bars made with olive oil and sea salt, cured for six weeks.</p>'
        + '<h3>In the trio</h3>' + specs([('Seaweed', 'Green, fresh and gently exfoliating'), ('Oat &amp; Honey', 'Soft and calming'), ('Rosemary', 'Herbal and bright')])
        + '<h3>Care</h3><p>Keep the bars on a draining dish between uses, and they will last for weeks.</p>' + SHIP
    ),
    'tide-mug': (
        '<p class="tf-lead">Thrown by hand in a small studio, glazed in colours taken from the shoreline. No two are exactly alike.</p>'
        + feature('potter-at-the-wheel', 'A potter shaping clay on a wheel', 'Made by hand',
                  'Each mug is thrown, trimmed and handled by one potter, then fired twice. The reactive glaze pools and breaks over the rim, so yours will be one of a kind.')
        + feature('tide-mug-detail-1', 'A reactive glaze breaking over the rim of the mug', 'The glaze', 'Sea, sand and ink glazes, each with a raw clay foot that you can feel in the hand.', True)
        + '<h3>Details</h3>' + specs([('Capacity', '350 ml'), ('Material', 'Stoneware'), ('Glazes', 'Sea, Sand, Ink')])
        + '<h3>Care</h3><p>Dishwasher and microwave safe.</p>' + SHIP
    ),
    'pebble-bowl-set': (
        '<p class="tf-lead">Four nesting bowls in soft, mismatched glazes, for breakfast, salads and everything between.</p>'
        + feature('pebble-bowl-set-detail-1', 'The four bowls side by side, one holding lemons', 'Made to be mixed',
                  'Cream, sea glass, sand and blue-grey: each bowl is a different glaze, so the table looks collected rather than matched.')
        + '<h3>Details</h3>' + specs([('Material', 'Stoneware'), ('Sizes', '12, 14, 16 and 18 cm'), ('Care', 'Dishwasher safe')]) + SHIP
    ),
    'shell-vase': (
        '<p class="tf-lead">A ribbed stoneware vase inspired by scallop shells, in a matte chalk glaze.</p>'
        + feature('shell-vase-large', 'The large shell vase with dried pampas', 'Two sizes',
                  'The small vase holds a single stem; the large one takes a loose armful of dried grasses. Both are watertight for fresh flowers.')
        + '<h3>Details</h3>' + specs([('Material', 'Stoneware, matte chalk glaze'), ('Small', '14 cm tall'), ('Large', '24 cm tall')]) + SHIP
    ),
    'saltglaze-pour-over': (
        '<p class="tf-lead">A single-cup stoneware dripper for slow mornings and better coffee.</p>'
        + feature('morning-coffee', 'A cup of coffee on a wooden table by a window', 'Slow down',
                  'Stoneware holds heat, so the water stays at the right temperature as it passes through the grounds. It fits standard #2 paper filters.')
        + '<h3>Details</h3>' + specs([('Material', 'Salt-glazed stoneware'), ('Filters', 'Standard #2'), ('Makes', 'One or two cups')]) + SHIP
    ),
    'morning-tide-coffee': (
        '<p class="tf-lead">Our house blend: medium-roasted Brazilian and Ethiopian beans with notes of milk chocolate, toasted almond and orange zest.</p>'
        + feature('morning-tide-coffee-ground', 'A scoop of ground coffee in front of the bag', 'Choose your grind',
                  'Whole bean for the freshest cup, or ground for filter or espresso. We roast weekly and ship within days.')
        + '<h3>Details</h3>' + specs([('Origin', 'Brazil and Ethiopia'), ('Roast', 'Medium'), ('Weight', '250 g'), ('Notes', 'Milk chocolate, toasted almond, orange zest')]) + SHIP
    ),
    'morning-tide-coffee-club': (
        '<p class="tf-lead">Fresh coffee at your door every month: our house blend and a rotating single origin, roasted the week it ships.</p>'
        + feature('morning-tide-coffee-club-detail-1', 'Pouring water over a pour-over dripper by a window', 'How it works',
                  'Choose monthly or every three months. Each box holds two 250 g bags, ships free, and you can cancel any time from your account.')
        + '<h3>Details</h3>' + specs([('In each box', 'Two 250 g bags'), ('Plans', 'Monthly, or every 3 months'), ('Shipping', 'Free on every box'), ('Cancel', 'Any time, from your account')])
    ),
    'weekend-by-the-sea-bundle': (
        '<p class="tf-lead">Everything for a slow weekend, gift-wrapped with a handwritten note.</p>'
        + feature('tide-mug-sea', 'The sea glaze Tide Mug', 'What is inside',
                  'A Tide Mug in the sea glaze, a Salt Turkish Towel in sand, a bag of Morning Tide Coffee and a Low Tide Candle. Together they cost less than apart.')
        + '<h3>In the bundle</h3>' + specs([('Tide Mug', 'Sea glaze'), ('Salt Turkish Towel', 'Sand'), ('Morning Tide Coffee', 'Whole bean, 250 g'), ('Low Tide Candle', 'Low Tide scent')]) + SHIP
    ),
    'tidewell-kitchen-recipe-book': (
        '<p class="tf-lead">Thirty-two simple coastal recipes for long lunches and slow evenings, laid out beautifully as a PDF.</p>'
        + feature('beach-picnic', 'A striped beach towel with watermelon slices', 'Inside the book',
                  'Grilled fish, bright salads, breads and a handful of good desserts, each with a full-page photo. Read it on any screen or print it at home.')
        + '<h3>Details</h3>' + specs([('Format', 'PDF, A4 and US Letter'), ('Pages', '64'), ('Delivery', 'Instant download after checkout')])
    ),
    'coastal-light-presets': (
        '<p class="tf-lead">Twelve photo presets that give your pictures the soft, sunlit look of our catalogue.</p>'
        + feature('sheets-by-the-ocean', 'Linen drying by the sea on a bright day', 'Made for sea light',
                  'Tuned for bright coastal light, overcast mornings and golden evenings. Each preset is a starting point: lower the strength to taste.')
        + '<h3>Details</h3>' + specs([('Works with', 'Lightroom desktop and mobile'), ('Files', '.xmp and .dng'), ('Delivery', 'Instant download after checkout')])
    ),
}
