const { readdirSync, cpSync, mkdirSync, existsSync, copyFileSync } = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, '..');
const outDir = path.join(rootDir, 'out');
const destDir = path.join(rootDir, 'public_html');

if (existsSync(outDir)) {
  mkdirSync(destDir, { recursive: true });
  const items = readdirSync(outDir);
  items.forEach((item) => {
    cpSync(path.join(outDir, item), path.join(destDir, item), { recursive: true, force: true });
  });

  // Ensure index.php, save-posts.php, upload.php, and .htaccess are synced from root to public_html, public, and out
  const vitalFiles = ['index.php', 'save-posts.php', 'upload.php', '.htaccess', 'seo-meta.php', 'persistent-data.php', 'posts-live.php', 'serve-upload.php'];
  vitalFiles.forEach((file) => {
    const rootSrc = path.join(rootDir, file);
    if (existsSync(rootSrc)) {
      copyFileSync(rootSrc, path.join(destDir, file));
      copyFileSync(rootSrc, path.join(rootDir, 'public', file));
      if (existsSync(outDir)) {
        copyFileSync(rootSrc, path.join(outDir, file));
      }
    }
  });

  // Ensure posts.json exists in root, public, out, and public_html
  const postsJsonSrc = path.join(rootDir, 'posts.json');
  if (existsSync(postsJsonSrc)) {
    copyFileSync(postsJsonSrc, path.join(destDir, 'posts.json'));
    copyFileSync(postsJsonSrc, path.join(rootDir, 'public', 'posts.json'));
    if (existsSync(outDir)) {
      copyFileSync(postsJsonSrc, path.join(outDir, 'posts.json'));
    }
  }

  console.log('✅ Successfully copied static export and dynamic endpoints to public_html/ and root');
  process.argv.push('--fix-flight');
  require('./fix-flight-lengths.js');
} else {
  console.log('⚠️ out/ directory not found, skipping copy.');
}
