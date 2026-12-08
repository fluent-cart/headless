<?php
/**
 * Tidewell demo store seed. Run from the WordPress root:
 *   wp eval-file <this folder>/seed.php <images-folder> [reset]
 *
 * <images-folder> is a local folder with the product images (<file>.jpg). Each image is added to the
 * media library once (meta _tidewell_asset = <file>), so no HTTP download is needed.
 * Idempotent: every product carries the meta _tidewell_demo = <slug>, and an existing product is left alone.
 * reset first deletes every Tidewell product, its variations, downloads and images.
 *
 * Only for a demo store in test mode: it sets the store name, currency and order mode.
 */

use FluentCart\Api\StoreSettings;
use FluentCart\App\Models\Product;
use FluentCart\App\Models\ProductDetail;
use FluentCart\App\Models\ProductDownload;
use FluentCart\App\Models\ProductVariation;
use FluentCart\App\Services\Async\DummyProductService;
use FluentCart\Framework\Support\Arr;

if (!defined('WP_CLI')) {
    exit;
}

$dir = __DIR__;
$images = rtrim((string) ($args[0] ?? ''), '/');
$reset = in_array('reset', $args, true);
if (!$images || !is_dir($images)) {
    WP_CLI::error('Pass the local folder that holds the product images.');
}
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

const TW_META = '_tidewell_demo';

if (!class_exists('TidewellImporter')) {
    class TidewellImporter extends DummyProductService
    {
        public function add(array $product)
        {
            $this->insert($product);
        }
    }
}

$find = function ($slug) {
    $ids = get_posts(['post_type' => 'fluent-products', 'post_status' => 'any', 'meta_key' => TW_META, 'meta_value' => $slug, 'fields' => 'ids', 'numberposts' => 1]);
    return $ids ? (int) $ids[0] : 0;
};

// 0. Reset
if ($reset) {
    $ids = get_posts(['post_type' => 'fluent-products', 'post_status' => 'any', 'meta_key' => TW_META, 'fields' => 'ids', 'numberposts' => -1]);
    foreach ($ids as $id) {
        // The images stay in the media library (meta _tidewell_asset); the next seed reuses them
        foreach (ProductVariation::query()->where('post_id', $id)->get() as $variation) {
            $variation->media()->delete();
            $variation->delete();
        }
        ProductDownload::query()->where('post_id', $id)->delete();
        ProductDetail::query()->where('post_id', $id)->delete();
        wp_delete_post($id, true);
    }
    WP_CLI::log(sprintf('reset: removed %d products', count($ids)));
}

// 1. Store settings: the brand and test mode
$settings = new StoreSettings();
$current = $settings->get();
$settings->save(array_merge($current, [
    'store_name' => 'Tidewell',
    'currency'   => 'USD',
    'order_mode' => 'test',
]));
$logo = $settings->get('store_logo');
if (!is_array($logo) || empty($logo['id']) || !get_post((int) $logo['id'])) {
    require_once ABSPATH . 'wp-admin/includes/media.php';
    require_once ABSPATH . 'wp-admin/includes/file.php';
    require_once ABSPATH . 'wp-admin/includes/image.php';
    $tmp = wp_tempnam('tidewell-logo.png');
    copy($dir . '/logo.png', $tmp);
    $logoId = media_handle_sideload(['name' => 'tidewell-logo.png', 'tmp_name' => $tmp], 0, 'Tidewell');
    if (!is_wp_error($logoId)) {
        $current = $settings->get();
        $current['store_logo'] = ['id' => $logoId, 'url' => wp_get_attachment_url($logoId)];
        $settings->save($current);
        WP_CLI::log('logo: set');
    }
}
update_option('blogname', 'Tidewell');
update_option('blogdescription', 'Coastal slow living: linen, ceramics and slow mornings.');
WP_CLI::log('store: Tidewell, USD, test mode');

// 2. Images: into the media library once, from the local folder
$raw = file_get_contents($dir . '/catalog.json');
preg_match_all('/\{assets\}\/([a-z0-9-]+)\.jpg/', $raw, $m);
$urls = [];
foreach (array_unique($m[1]) as $file) {
    $existing = get_posts(['post_type' => 'attachment', 'post_status' => 'any', 'meta_key' => '_tidewell_asset', 'meta_value' => $file, 'fields' => 'ids', 'numberposts' => 1]);
    $attachmentId = $existing ? (int) $existing[0] : 0;
    if (!$attachmentId) {
        $tmp = wp_tempnam($file . '.jpg');
        copy($images . '/' . $file . '.jpg', $tmp);
        $attachmentId = media_handle_sideload(['name' => $file . '.jpg', 'tmp_name' => $tmp], 0);
        if (is_wp_error($attachmentId)) {
            WP_CLI::error("image $file: " . $attachmentId->get_error_message());
        }
        update_post_meta($attachmentId, '_tidewell_asset', $file);
    }
    $urls['{assets}/' . $file . '.jpg'] = wp_get_attachment_url($attachmentId);
}
WP_CLI::log(sprintf('images: %d in the media library', count($urls)));

// 3. Products
$catalog = json_decode(strtr($raw, $urls), true);
$importer = new TidewellImporter();
$created = 0;
foreach ($catalog as $product) {
    $slug = $product['_slug'];
    unset($product['_slug']);
    $existingId = $find($slug);
    if ($existingId) {
        // Keep the product (orders point at it); refresh only its copy
        wp_update_post(['ID' => $existingId, 'post_content' => $product['post_content'], 'post_excerpt' => $product['post_excerpt']]);
        WP_CLI::log("updated copy: $slug");
        continue;
    }
    try {
        $importer->add($product);
    } catch (\Throwable $e) {
        WP_CLI::warning("failed: $slug: " . $e->getMessage());
        continue;
    }
    global $wpdb;
    $id = (int) $wpdb->get_var($wpdb->prepare(
        "SELECT p.ID FROM {$wpdb->posts} p LEFT JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = %s
         WHERE p.post_type = 'fluent-products' AND p.post_title = %s AND m.meta_id IS NULL ORDER BY p.ID DESC LIMIT 1",
        TW_META, $product['post_title']
    ));
    if (!$id) {
        WP_CLI::warning("no product created: $slug");
        continue;
    }
    update_post_meta($id, TW_META, $slug);
    wp_update_post(['ID' => $id, 'post_name' => $slug]);
    $created++;
    WP_CLI::log("created #$id $slug");
}

// 4. Bundles and downloads
$extras = json_decode(file_get_contents($dir . '/extras.json'), true);
foreach ($extras as $slug => $extra) {
    if ($slug[0] === '_') {
        continue;
    }
    $id = $find($slug);
    if (!$id) {
        continue;
    }

    if (!empty($extra['bundle'])) {
        $childIds = [];
        foreach ($extra['bundle'] as $childSlug) {
            $childId = $find($childSlug);
            $detail = $childId ? ProductDetail::query()->where('post_id', $childId)->first() : null;
            if ($detail && $detail->default_variation_id) {
                $childIds[] = (int) $detail->default_variation_id;
            }
        }
        foreach (ProductVariation::query()->where('post_id', $id)->get() as $variation) {
            $info = (array) $variation->other_info;
            $info['is_bundle_product'] = 'yes';
            $info['bundle_child_ids'] = $childIds;
            $variation->other_info = $info;
            $variation->save();
        }
        $detail = ProductDetail::query()->where('post_id', $id)->first();
        $info = (array) $detail->other_info;
        $info['is_bundle_product'] = 'yes';
        $detail->other_info = $info;
        $detail->save();
        WP_CLI::log("bundle: $slug holds " . count($childIds) . ' items');
    }

    if (!empty($extra['digital']) && !ProductDownload::query()->where('post_id', $id)->exists()) {
        $source = $dir . '/downloads/' . $slug . '.pdf';
        if (!file_exists($source)) {
            WP_CLI::warning("download file missing: $source");
            continue;
        }
        $target = wp_get_upload_dir()['basedir'] . '/fluent-cart';
        wp_mkdir_p($target);
        $name = 'tidewell-' . $slug . '.pdf';
        copy($source, $target . '/' . $name);
        ProductDownload::query()->create([
            'post_id'              => $id,
            'product_variation_id' => [],
            'download_identifier'  => wp_generate_uuid4(),
            'title'                => get_the_title($id) . ' (PDF)',
            'type'                 => 'pdf',
            'driver'               => 'local',
            'file_name'            => $name,
            'file_path'            => $name,
            'file_url'             => $name,
            'file_size'            => filesize($source),
            'settings'             => ['download_limit' => '', 'download_expiry' => ''],
            'serial'               => 1,
        ]);
        WP_CLI::log("download: $slug");
    }
}

// 4b. Shipping: one worldwide zone with a flat $6 rate (the Coffee Club ships free, per product)
$zone = \FluentCart\App\Models\ShippingZone::query()->where('name', 'Worldwide')->first();
if (!$zone) {
    $zone = \FluentCart\App\Models\ShippingZone::query()->create(['name' => 'Worldwide', 'region' => 'all', 'order' => 0]);
    \FluentCart\App\Models\ShippingMethod::query()->create([
        'zone_id'    => $zone->id,
        'title'      => 'Standard shipping',
        'type'       => 'flat_rate',
        'amount'     => 6,
        'settings'   => ['configure_rate' => 'per_order'],
        'is_enabled' => 1,
    ]);
    WP_CLI::log('shipping: Worldwide zone, flat $6');
}

// 4c. Sample reviews (demo data: "Sample reviewer", never a verified purchase) and the welcome coupon
$touched = [];
foreach ((array) ($extras['_reviews'] ?? []) as $i => $row) {
    $postId = $find($row['slug']);
    if (!$postId) {
        continue;
    }
    $tag = 'sample-' . ($i + 1);
    $exists = \FluentCart\App\Models\ProductReview::query()->where('post_id', $postId)->where('title', $row['title'])->exists();
    if ($exists) {
        continue;
    }
    $review = \FluentCart\App\Models\ProductReview::query()->create([
        'post_id'        => $postId,
        'reviewer_name'  => 'Sample reviewer',
        'reviewer_email' => 'sample-reviewer@example.com',
        'title'          => $row['title'],
        'review'         => $row['review'],
        'rating'         => (int) $row['rating'],
        'other_info'     => ['tidewell_sample' => $tag],
    ]);
    \FluentCart\App\Models\ProductReview::query()->where('id', $review->id)->update(['status' => 'approved', 'is_verified' => 0]);
    $touched[] = $postId;
}
if ($touched) {
    \FluentCart\Api\Resource\ProductReviewResource::recalculateProductRatings($touched);
    WP_CLI::log('reviews: ' . count($touched) . ' sample reviews');
}
$coupon = $extras['_coupon'] ?? null;
if ($coupon && !\FluentCart\App\Models\Coupon::query()->where('code', $coupon['code'])->exists()) {
    \FluentCart\App\Models\Coupon::query()->create([
        'title' => $coupon['title'], 'code' => $coupon['code'], 'status' => 'active', 'type' => $coupon['type'],
        'amount' => $coupon['amount'], 'stackable' => 'no', 'priority' => 1, 'use_count' => 0, 'notes' => 'Tidewell demo', 'conditions' => [],
    ]);
    WP_CLI::log('coupon: ' . $coupon['code']);
}

// 5. Image ids: colour x size products keep image URLs without ids; fill them in for responsive sizes
$idFor = function (array $image) {
    if (!empty($image['id']) || empty($image['url'])) {
        return $image;
    }
    $attachmentId = attachment_url_to_postid($image['url']);
    if ($attachmentId) {
        $image['id'] = $attachmentId;
    }
    return $image;
};
foreach (get_posts(['post_type' => 'fluent-products', 'post_status' => 'any', 'meta_key' => TW_META, 'fields' => 'ids', 'numberposts' => -1]) as $id) {
    $gallery = get_post_meta($id, 'fluent-products-gallery-image', true);
    if (is_array($gallery)) {
        update_post_meta($id, 'fluent-products-gallery-image', array_map($idFor, $gallery));
        if (!has_post_thumbnail($id) && !empty($gallery[0])) {
            $first = $idFor($gallery[0]);
            if (!empty($first['id'])) {
                set_post_thumbnail($id, $first['id']);
            }
        }
    }
    foreach (ProductVariation::query()->where('post_id', $id)->get() as $variation) {
        $media = $variation->media()->first();
        if ($media && is_array($media->meta_value)) {
            $media->meta_value = array_map($idFor, $media->meta_value);
            $media->save();
        }
    }
}

WP_CLI::success(sprintf('Tidewell: %d products created, %d in the store.', $created, count(get_posts(['post_type' => 'fluent-products', 'post_status' => 'any', 'meta_key' => TW_META, 'fields' => 'ids', 'numberposts' => -1]))));
