<?php
/**
 * Article text and uploaded photos live outside the git checkout.
 * Hostinger replaces the repository on every push; this folder is a sibling
 * of the repo, so deploys do not delete previously published stories or images.
 */

function tf_git_root(string $start): ?string
{
    $dir = $start;
    for ($i = 0; $i < 8; $i++) {
        if (is_dir($dir . DIRECTORY_SEPARATOR . '.git') || is_file($dir . DIRECTORY_SEPARATOR . '.git')) {
            return $dir;
        }
        $parent = dirname($dir);
        if ($parent === $dir) {
            return null;
        }
        $dir = $parent;
    }
    return null;
}

function tf_persistent_root(): string
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $git = tf_git_root(__DIR__);
    $candidates = [];
    if ($git) {
        $candidates[] = dirname($git) . DIRECTORY_SEPARATOR . 'tellyfilmy-data';
    }
    if (!empty($_SERVER['DOCUMENT_ROOT'])) {
        $candidates[] = dirname($_SERVER['DOCUMENT_ROOT']) . DIRECTORY_SEPARATOR . 'tellyfilmy-data';
    }
    $candidates[] = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'tellyfilmy-data';

    foreach (array_unique($candidates) as $root) {
        if (!is_dir($root)) {
            @mkdir($root, 0755, true);
        }
        $uploads = $root . DIRECTORY_SEPARATOR . 'uploads';
        if (!is_dir($uploads)) {
            @mkdir($uploads, 0755, true);
        }
        if (is_dir($root) && is_writable($root) && is_dir($uploads) && is_writable($uploads)) {
            $cached = $root;
            return $cached;
        }
    }

    $cached = $candidates[0];
    return $cached;
}

function tf_uploads_dir(): string
{
    $dir = tf_persistent_root() . DIRECTORY_SEPARATOR . 'uploads';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    tf_migrate_uploads($dir);
    return $dir;
}

function tf_repo_upload_dirs(): array
{
    $git = tf_git_root(__DIR__);
    $roots = [__DIR__];
    if ($git) {
        $roots[] = $git;
        $roots[] = $git . DIRECTORY_SEPARATOR . 'public_html';
        $roots[] = $git . DIRECTORY_SEPARATOR . 'public';
    }
    $dirs = [];
    foreach ($roots as $root) {
        $dirs[] = rtrim($root, '/\\') . DIRECTORY_SEPARATOR . 'uploads';
    }
    return array_values(array_unique($dirs));
}

function tf_migrate_uploads(string $dest): void
{
    foreach (tf_repo_upload_dirs() as $src) {
        if (!is_dir($src) || realpath($src) === realpath($dest)) {
            continue;
        }
        $files = @scandir($src);
        if (!is_array($files)) {
            continue;
        }
        foreach ($files as $name) {
            if ($name === '.' || $name === '..' || $name === '.htaccess') {
                continue;
            }
            $from = $src . DIRECTORY_SEPARATOR . $name;
            $to = $dest . DIRECTORY_SEPARATOR . $name;
            if (is_file($from) && !is_file($to)) {
                @copy($from, $to);
            }
        }
    }
}

function tf_repo_posts_paths(): array
{
    $git = tf_git_root(__DIR__);
    $paths = [
        __DIR__ . DIRECTORY_SEPARATOR . 'posts.json',
    ];
    if ($git) {
        $paths[] = $git . DIRECTORY_SEPARATOR . 'posts.json';
        $paths[] = $git . DIRECTORY_SEPARATOR . 'public_html' . DIRECTORY_SEPARATOR . 'posts.json';
        $paths[] = $git . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'posts.json';
    }
    $paths[] = __DIR__ . DIRECTORY_SEPARATOR . 'public_html' . DIRECTORY_SEPARATOR . 'posts.json';
    $paths[] = __DIR__ . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'posts.json';
    return array_values(array_unique($paths));
}

function tf_posts_json_path(): string
{
    $path = tf_persistent_root() . DIRECTORY_SEPARATOR . 'posts.json';
    if (!is_file($path)) {
        $bestRaw = null;
        $bestCount = -1;
        foreach (tf_repo_posts_paths() as $candidate) {
            if (!is_file($candidate) || !is_readable($candidate)) {
                continue;
            }
            $raw = @file_get_contents($candidate);
            $decoded = @json_decode($raw, true);
            if (is_array($decoded) && count($decoded) > $bestCount) {
                $bestCount = count($decoded);
                $bestRaw = $raw;
            }
        }
        if ($bestRaw !== null) {
            @file_put_contents($path, $bestRaw);
            @chmod($path, 0666);
        }
    }
    return $path;
}

function tf_load_posts(): array
{
    $path = tf_posts_json_path();
    if (is_file($path) && is_readable($path)) {
        $decoded = json_decode((string) file_get_contents($path), true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }

    $posts = [];
    foreach (tf_repo_posts_paths() as $candidate) {
        if (!is_file($candidate) || !is_readable($candidate)) {
            continue;
        }
        $decoded = json_decode((string) file_get_contents($candidate), true);
        if (is_array($decoded) && count($decoded) > count($posts)) {
            $posts = $decoded;
        }
    }
    return $posts;
}

function tf_save_posts(array $posts): bool
{
    $json = json_encode($posts, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        return false;
    }
    $path = tf_posts_json_path();
    $written = @file_put_contents($path, $json);
    if ($written === false) {
        return false;
    }
    @chmod($path, 0666);

    foreach (tf_repo_posts_paths() as $candidate) {
        $dir = dirname($candidate);
        if (is_dir($dir)) {
            @file_put_contents($candidate, $json);
            @chmod($candidate, 0666);
        }
    }
    return true;
}

function tf_find_upload(string $filename): ?string
{
    $filename = basename($filename);
    if (!preg_match('/^[A-Za-z0-9._-]+$/', $filename)) {
        return null;
    }
    $candidates = [tf_uploads_dir() . DIRECTORY_SEPARATOR . $filename];
    foreach (tf_repo_upload_dirs() as $dir) {
        $candidates[] = $dir . DIRECTORY_SEPARATOR . $filename;
    }
    foreach ($candidates as $path) {
        if (is_file($path) && is_readable($path)) {
            return $path;
        }
    }
    return null;
}
