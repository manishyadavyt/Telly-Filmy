<?php
/**
 * TellyFilmy Universal Dynamic Router & Fallback Handler
 * Handles dynamic routing for /posts/{slug}, /category/{category}, /admin routes
 * Serves dynamic content and client-side SPA hydration for newly published articles.
 */

require_once __DIR__ . '/seo-meta.php';

// Disable all caching for dynamic route resolution
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');

// One preferred host. Static files are redirected in .htaccess; this covers PHP routes.
$host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
if ($host === 'tellyfilmy.com') {
    $target = 'https://www.tellyfilmy.com' . ($_SERVER['REQUEST_URI'] ?? '/');
    header('Location: ' . $target, true, 301);
    exit;
}

$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$path = parse_url($requestUri, PHP_URL_PATH);
$path = trim($path, '/');

// Candidate locations for posts.json
$candidateJsonPaths = [
    __DIR__ . '/posts.json',
    __DIR__ . '/public_html/posts.json',
    __DIR__ . '/public/posts.json',
    dirname(__DIR__) . '/public_html/posts.json',
    dirname(__DIR__) . '/posts.json',
];

$posts = [];
foreach ($candidateJsonPaths as $p) {
    if (file_exists($p) && is_readable($p)) {
        $raw = @file_get_contents($p);
        $decoded = @json_decode($raw, true);
        if (is_array($decoded) && count($decoded) > count($posts)) {
            $posts = $decoded;
        }
    }
}

// Check if direct static html exists
$candidateHtmlPaths = [
    __DIR__ . '/' . $path . '.html',
    __DIR__ . '/public_html/' . $path . '.html',
    __DIR__ . '/' . $path . '/index.html',
    __DIR__ . '/public_html/' . $path . '/index.html',
];

foreach ($candidateHtmlPaths as $htmlPath) {
    if (file_exists($htmlPath) && is_file($htmlPath)) {
        header('Content-Type: text/html; charset=UTF-8');
        readfile($htmlPath);
        exit;
    }
}

// Locate the 404/SPA template shell
$spaShell = null;
$candidate404 = [
    __DIR__ . '/404.html',
    __DIR__ . '/public_html/404.html',
    __DIR__ . '/_not-found.html',
    __DIR__ . '/public_html/_not-found.html',
    __DIR__ . '/index.html',
    __DIR__ . '/public_html/index.html',
];

foreach ($candidate404 as $p404) {
    if (file_exists($p404) && is_file($p404)) {
        $spaShell = file_get_contents($p404);
        break;
    }
}

// If this is an admin edit route: /admin/edit/* or /admin/edit
if (preg_match('#^admin/edit(/.*)?$#', $path)) {
    $candidateEditHtml = [
        __DIR__ . '/admin/edit.html',
        __DIR__ . '/public_html/admin/edit.html',
        dirname(__DIR__) . '/public_html/admin/edit.html',
        dirname(__DIR__) . '/out/admin/edit.html',
    ];
    foreach ($candidateEditHtml as $eh) {
        if (file_exists($eh) && is_file($eh)) {
            header('HTTP/1.1 200 OK');
            header('Content-Type: text/html; charset=UTF-8');
            readfile($eh);
            exit;
        }
    }
}

// If this is a single post route: /posts/{slug}
if (preg_match('#^posts/([a-zA-Z0-9_-]+)$#', $path, $matches)) {
    $slug = $matches[1];
    $foundPost = null;
    foreach ($posts as $p) {
        if (isset($p['slug']) && $p['slug'] === $slug) {
            $foundPost = $p;
            break;
        }
    }

    if ($foundPost && $spaShell) {
        header('HTTP/1.1 200 OK');
        header('Content-Type: text/html; charset=UTF-8');
        echo tf_apply_post_seo($spaShell, $foundPost, $slug);
        exit;
    }

    if ($spaShell) {
        http_response_code(404);
        header('Content-Type: text/html; charset=UTF-8');
        header('X-Robots-Tag: noindex, nofollow');
        echo tf_apply_not_found($spaShell);
        exit;
    }
}

// Alias category URLs (for example /category/spoilers) redirect to the canonical category.
$categoryAliases = [
    'bollywood' => 'bollywood',
    'movies' => 'bollywood',
    'cinema' => 'bollywood',
    'tv-serials' => 'tv-serials',
    'television' => 'tv-serials',
    'tv' => 'tv-serials',
    'tv-shows' => 'tv-serials',
    'tv-serials-updates' => 'tv-serials',
    'entertainment' => 'entertainment',
    'celebrity-news' => 'entertainment',
    'general' => 'entertainment',
    'reality-tv' => 'reality-tv',
    'reality-shows' => 'reality-tv',
    'bhojpuri' => 'bhojpuri',
    'bhojpuri-cinema' => 'bhojpuri',
    'media-marketing' => 'media-marketing',
    'marketing' => 'media-marketing',
    'business' => 'business',
    'finance' => 'business',
    'industry' => 'business',
    'ott' => 'ott',
    'ott-releases' => 'ott',
    'web-series' => 'ott',
    'web-stories' => 'ott',
    'trending' => 'trending',
    'spoilers' => 'trending',
    'hot' => 'trending',
    'viral' => 'trending',
];

if (preg_match('#^category/([^/]+)$#', $path, $catMatch)) {
    $requested = strtolower(rawurldecode($catMatch[1]));
    $requested = trim(preg_replace('/\.html$/', '', $requested), '/');
    if (isset($categoryAliases[$requested]) && $categoryAliases[$requested] !== $requested) {
        header('Location: https://www.tellyfilmy.com/category/' . $categoryAliases[$requested], true, 301);
        exit;
    }
}

// Unknown URLs must be real 404s. A 200 homepage shell made Google treat them as duplicates.
if ($spaShell) {
    http_response_code(404);
    header('Content-Type: text/html; charset=UTF-8');
    header('X-Robots-Tag: noindex, nofollow');
    echo tf_apply_not_found($spaShell);
    exit;
}

// Fallback plain 404
header('HTTP/1.1 404 Not Found');
echo '<h1>404 Not Found</h1><p>The requested page could not be located.</p>';
exit;
