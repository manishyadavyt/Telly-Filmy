<?php
/**
 * Shared SEO tag helpers for the PHP fallback router and article publisher.
 * Keeps canonical, robots and social tags aligned with the Next.js pages.
 */

function tf_h($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function tf_brand_title($raw): string
{
    $clean = trim((string) preg_replace('/\s*\|\s*Telly\s*Filmy\s*$/iu', '', (string) $raw));
    if ($clean === '') {
        return 'Telly Filmy';
    }
    return $clean . ' | Telly Filmy';
}

function tf_abs_image($img): string
{
    $img = trim((string) ($img !== '' && $img !== null ? $img : '/logo.png'));
    if ($img === '') {
        $img = '/logo.png';
    }
    if (!preg_match('#^https?://#i', $img)) {
        $img = 'https://www.tellyfilmy.com' . ($img[0] === '/' ? $img : '/' . $img);
    }
    return $img;
}

function tf_upsert_head_tag(string $html, string $pattern, string $tag): string
{
    $html = preg_replace($pattern, '', $html);
    return preg_replace('#</head>#i', $tag . "\n</head>", $html, 1);
}

function tf_apply_post_seo(string $html, array $post, string $slug): string
{
    $title = tf_brand_title($post['metaTitle'] ?? $post['title'] ?? 'Article');
    $headline = trim((string) ($post['title'] ?? $title));
    $description = trim((string) ($post['metaDescription'] ?? $post['excerpt'] ?? $headline));
    $image = tf_abs_image($post['imageUrl'] ?? '/logo.png');
    $url = 'https://www.tellyfilmy.com/posts/' . $slug;
    $published = trim((string) ($post['date'] ?? ''));
    $authorName = trim((string) ($post['author']['name'] ?? 'Telly Filmy'));
    if ($authorName === '') {
        $authorName = 'Telly Filmy';
    }

    $html = preg_replace('#<title>.*?</title>#is', '<title>' . tf_h($title) . '</title>', $html, 1);
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']description["\'][^>]*>\s*#i',
        '<meta name="description" content="' . tf_h($description) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<link[^>]+rel=["\']canonical["\'][^>]*>\s*#i',
        '<link rel="canonical" href="' . tf_h($url) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']robots["\'][^>]*>\s*#i',
        '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+property=["\']og:title["\'][^>]*>\s*#i',
        '<meta property="og:title" content="' . tf_h($headline) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+property=["\']og:description["\'][^>]*>\s*#i',
        '<meta property="og:description" content="' . tf_h($description) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+property=["\']og:image["\'][^>]*>\s*#i',
        '<meta property="og:image" content="' . tf_h($image) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+property=["\']og:url["\'][^>]*>\s*#i',
        '<meta property="og:url" content="' . tf_h($url) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+property=["\']og:type["\'][^>]*>\s*#i',
        '<meta property="og:type" content="article"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']twitter:card["\'][^>]*>\s*#i',
        '<meta name="twitter:card" content="summary_large_image"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']twitter:title["\'][^>]*>\s*#i',
        '<meta name="twitter:title" content="' . tf_h($headline) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']twitter:description["\'][^>]*>\s*#i',
        '<meta name="twitter:description" content="' . tf_h($description) . '"/>'
    );
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']twitter:image["\'][^>]*>\s*#i',
        '<meta name="twitter:image" content="' . tf_h($image) . '"/>'
    );

    $isBrand = (bool) preg_match('/telly\s*filmy/i', $authorName);
    $author = $isBrand
        ? ['@type' => 'Organization', 'name' => 'Telly Filmy', 'url' => 'https://www.tellyfilmy.com']
        : ['@type' => 'Person', 'name' => $authorName, 'url' => 'https://www.tellyfilmy.com/about'];

    $schema = [
        '@context' => 'https://schema.org',
        '@type' => 'NewsArticle',
        'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $url],
        'headline' => $headline,
        'description' => $description,
        'image' => [$image],
        'author' => $author,
        'publisher' => [
            '@type' => 'NewsMediaOrganization',
            'name' => 'Telly Filmy',
            'url' => 'https://www.tellyfilmy.com',
            'logo' => [
                '@type' => 'ImageObject',
                'url' => 'https://www.tellyfilmy.com/logo.png',
            ],
        ],
    ];
    if ($published !== '') {
        $schema['datePublished'] = $published;
        $schema['dateModified'] = $published;
    }

    $json = json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (is_string($json)) {
        $html = preg_replace(
            '#</head>#i',
            '<script type="application/ld+json">' . $json . '</script>' . "\n</head>",
            $html,
            1
        );
    }

    return $html;
}

function tf_apply_not_found(string $html): string
{
    $html = preg_replace('#<link[^>]+rel=["\']canonical["\'][^>]*>\s*#i', '', $html);
    $html = tf_upsert_head_tag(
        $html,
        '#<meta[^>]+name=["\']robots["\'][^>]*>\s*#i',
        '<meta name="robots" content="noindex, nofollow"/>'
    );
    return $html;
}
