#!/usr/bin/env node
/**
 * After `vite build`, merges the static landing-site files from public/
 * into dist/ so Cloudflare Pages gets everything in one folder.
 *
 * Files copied: everything in public/ EXCEPT app/ and how-it-works/
 * (those are produced by Vite and already in dist/).
 */
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const PUBLIC = resolve(__dir, '../public');
const DIST = resolve(__dir, '../dist');

const SKIP = new Set(['app']);

for (const entry of readdirSync(PUBLIC)) {
  if (SKIP.has(entry)) continue;
  const src = resolve(PUBLIC, entry);
  const dest = resolve(DIST, entry);
  cpSync(src, dest, { recursive: true, force: true });
  console.log('copied', entry, '->', dest);
}

// Only publish the street design's browser assets. The preview server and
// experimental matching code stay outside the public build.
const STREET = resolve(__dir, '../docs/design-explorations/iris-street');
for (const name of ['street.css', 'pages.css', 'shared.css', 'street.js', 'shared.js',
                    'street.webp', 'mercor.png', 'mail-art.png', 'comparison-art.png']) {
  cpSync(resolve(STREET, name), resolve(DIST, name));
}
cpSync(resolve(STREET, 'iris-hero.jpg'), resolve(DIST, 'media/iris-hero.jpg'));

// Use the same footer as other marketing pages, including the mobile disclosures.
const footer = readFileSync(resolve(PUBLIC, 'about/index.html'), 'utf8').match(/<footer class="sf">[\s\S]*?<\/footer>/)?.[0];
if (!footer) throw new Error('Missing marketing footer');
function stylePage(html, home) {
  html = html.replace('<!-- marketing-footer -->', () => footer);
  const theme = home ? 'street' : 'pages';
  const styles = `<link rel="stylesheet" href="/${theme}.css"><link rel="stylesheet" href="/shared.css">`;
  const scripts = (home ? '<script src="/street.js"></script>' : '') + '<script src="/shared.js"></script>';
  html = html.replaceAll('<a href="/#pricing">Pricing</a>', '')
    .replace('<nav aria-label="Product"><h3>Product</h3>', '$&<a href="/pricing/">Pricing</a>')
    .replace('</head>', styles + '</head>')
    .replace('</body>', scripts + '</body>');
  if (html.includes('iris-og.jpg')) {
    const alt = 'Iris job search with interview notifications above an illustrated city street';
    html = html.replace(/iris-og\.jpg(?:\?v=\d+)?/g, 'iris-hero.jpg?v=1')
      .replace(/<meta (?:property="og:image:alt"|name="twitter:image:alt")[^>]*>/g, '')
      .replace('</head>', `<meta property="og:image:alt" content="${alt}"><meta name="twitter:image:alt" content="${alt}"></head>`);
  }
  return html;
}

// Analytics and search-console tags come from build-time environment variables,
// so nothing is added until the owner has real IDs.
const GA = process.env.IRIS_GA_ID;
const GSC = process.env.IRIS_GSC_TOKEN;
const BING = process.env.IRIS_BING_TOKEN;
const valid = v => !v || /^[\w.-]+$/.test(v);
if (!valid(GA) || !valid(GSC) || !valid(BING)) throw new Error('Invalid analytics or verification ID');
const tags = [
  GSC && `<meta name="google-site-verification" content="${GSC}">`,
  BING && `<meta name="msvalidate.01" content="${BING}">`,
  GA && `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${GA}');</script>`,
].filter(Boolean).join('');
function inject(dir, marketing = true) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'assets' && entry.name !== 'media') inject(path, marketing && entry.name !== 'app'); continue; }
    if (!entry.name.endsWith('.html') || (!marketing && !tags)) continue;
    let html = readFileSync(path, 'utf8');
    if (marketing) html = stylePage(html, path === resolve(DIST, 'index.html'));
    writeFileSync(path, html.replace('</head>', `${tags}</head>`));
  }
}
inject(DIST);

console.log('done');
