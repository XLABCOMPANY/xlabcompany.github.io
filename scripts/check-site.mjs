/**
 * @file Zero-dependency validator for built static HTML, sitemaps, hreflang, and JSON-LD in `docs/`.
 * 💡 WHY: Verifies required files, heading hierarchy, metadata lengths, bidirectional hreflang,
 *    sitemap consistency, Play referrer encoding, and public repo hygiene before pushing.
 * Run: `node scripts/check-site.mjs`
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE } from '../src/content.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const DOCS = join(ROOT, 'docs');

const errors = [];
const fail = (msg) => errors.push(msg);

function walkFiles(dir, extFilter = null, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, extFilter, out);
    else if (!extFilter || entry.endsWith(extFilter)) out.push(full);
  }
  return out;
}

function decodeEntities(str) {
  return str
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function stripTags(html) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function extractAttr(tag, attr) {
  const m = tag.match(new RegExp(`\\b${attr}=(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[1] ?? m[2] ?? '') : null;
}

// 1. Required files
const requiredFiles = [
  '.nojekyll',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'sitemap-hub.xml',
  'llms.txt',
  `${SITE.indexNowKey}.txt`,
  'assets/xlab-mark.svg',
  'assets/robindocs-icon.svg',
  'assets/duoclone-icon.webp',
  'assets/xcloudphone-icon.png',
  'assets/og.png',
  'assets/og-vi.png',
  'assets/fonts/LICENSES.txt',
  'index.html',
  'vi/index.html',
];
for (const rel of requiredFiles) {
  if (!existsSync(join(DOCS, rel))) fail(`Missing required file in docs/: ${rel}`);
}

if (existsSync(join(DOCS, `${SITE.indexNowKey}.txt`))) {
  const val = readFileSync(join(DOCS, `${SITE.indexNowKey}.txt`), 'utf8').trim();
  if (val !== SITE.indexNowKey) fail(`IndexNow key mismatch: ${val}`);
}

if (existsSync(join(DOCS, 'robots.txt'))) {
  const robots = readFileSync(join(DOCS, 'robots.txt'), 'utf8');
  for (const bot of ['*', 'GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended']) {
    if (!robots.includes(`User-agent: ${bot}`)) fail(`robots.txt missing ${bot}`);
  }
  if (!robots.includes(`Sitemap: ${SITE.url}sitemap.xml`)) fail('robots.txt missing root sitemap directive');
}

// 2. HTML checks
const htmlFiles = walkFiles(DOCS, '.html').sort();
const idIndex = new Map();
const pageInfo = new Map();

for (const file of htmlFiles) {
  const relPath = relative(DOCS, file).replaceAll('\\', '/');
  const html = readFileSync(file, 'utf8');
  const ids = new Set();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1]);
  idIndex.set(relPath, ids);
}

for (const file of htmlFiles) {
  const relPath = relative(DOCS, file).replaceAll('\\', '/');
  const html = readFileSync(file, 'utf8');
  const is404 = relPath === '404.html';

  const h1s = [...html.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi)];
  if (h1s.length !== 1) fail(`${relPath}: expected 1 <h1>, got ${h1s.length}`);

  const mains = [...html.matchAll(/<main\b/gi)];
  if (mains.length !== 1) fail(`${relPath}: expected 1 <main>, got ${mains.length}`);

  // Heading hierarchy check (no skipped levels)
  const headingLevels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  for (let i = 1; i < headingLevels.length; i++) {
    if (headingLevels[i] > headingLevels[i - 1] + 1) {
      fail(`${relPath}: skipped heading level h${headingLevels[i - 1]} -> h${headingLevels[i]}`);
    }
  }

  const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = titleM ? decodeEntities(titleM[1].trim()) : '';
  if (!title || title.length > 60) fail(`${relPath}: title length ${title.length} invalid ("${title}")`);

  const descM = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  const desc = descM ? decodeEntities(descM[1].trim()) : '';
  if (!is404 && (desc.length < 110 || desc.length > 158)) {
    fail(`${relPath}: meta description length ${desc.length} outside 110-158`);
  }

  const canonM = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i);
  if (is404) {
    if (canonM) fail('404.html must not have canonical');
    if (!/<meta\s+name="robots"\s+content="noindex"/i.test(html)) fail('404.html missing noindex');
  } else {
    if (!canonM) {
      fail(`${relPath}: missing canonical`);
    } else {
      const canonical = canonM[1];
      const alts = new Map();
      for (const m of html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi)) {
        alts.set(m[1], m[2]);
      }
      if (!alts.has('x-default')) fail(`${relPath}: missing hreflang x-default`);
      const langM = html.match(/<html\s+lang="([^"]+)"/i);
      const htmlLang = langM ? langM[1] : '';
      if (!alts.has(htmlLang)) fail(`${relPath}: missing self hreflang="${htmlLang}"`);
      if (alts.get(htmlLang) !== canonical) fail(`${relPath}: self hreflang !== canonical`);
      pageInfo.set(canonical, { relPath, alts, htmlLang });
    }

    const ldM = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!ldM) {
      fail(`${relPath}: missing JSON-LD`);
    } else {
      try {
        const parsed = JSON.parse(ldM[1]);
        const graph = parsed['@graph'];
        if (!Array.isArray(graph)) fail(`${relPath}: JSON-LD missing @graph`);
        const org = graph.find((n) => n['@type'] === 'Organization');
        if (!org || org['@id'] !== SITE.orgId) fail(`${relPath}: Organization @id mismatch`);
        if (!graph.some((n) => n['@type'] === 'ItemList')) fail(`${relPath}: missing ItemList in JSON-LD`);
      } catch (e) {
        fail(`${relPath}: JSON-LD parse error: ${e.message}`);
      }
    }
  }

  // Link & asset checks
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = extractAttr(`<a ${m[1]}>`, 'href');
    const inner = stripTags(m[2]);
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) continue;

    if (href.startsWith('https://') || href.startsWith('http://')) {
      if (!inner) fail(`${relPath}: empty external anchor for ${href}`);
      if (href.startsWith('https://robindocs.com/') && href !== 'https://robindocs.com/' && href.endsWith('/')) {
        fail(`${relPath}: robindocs.com subpage URL must not have trailing slash: ${href}`);
      }
      if (href.startsWith('https://play.google.com/store/apps/details')) {
        const u = new URL(href);
        const ref = u.searchParams.get('referrer') || '';
        const rp = new URLSearchParams(ref);
        if (rp.get('utm_source') !== 'xlabcompany.github.io') fail(`${relPath}: Play utm_source mismatch`);
        if (!/^[A-Za-z0-9._-]+$/.test(rp.get('utm_campaign') || '')) {
          fail(`${relPath}: Play utm_campaign invalid: ${rp.get('utm_campaign')}`);
        }
      }
      continue;
    }

    if (href.startsWith('#')) {
      const frag = href.slice(1);
      if (!idIndex.get(relPath)?.has(frag)) fail(`${relPath}: broken fragment #${frag}`);
      continue;
    }

    const [pathPart] = href.split('#');
    const baseDir = dirname(relPath);
    let resolved = normalize(baseDir === '.' ? pathPart : join(baseDir, pathPart)).replaceAll('\\', '/');
    if (resolved === '.' || resolved === '') resolved = 'index.html';
    else if (resolved.endsWith('/')) resolved = `${resolved}index.html`;
    else if (!resolved.includes('.')) resolved = `${resolved}/index.html`;
    if (!existsSync(join(DOCS, resolved))) fail(`${relPath}: broken relative link "${href}" -> ${resolved}`);
  }

  for (const m of html.matchAll(/<(?:img|link)\b([^>]*)>/gi)) {
    const tag = `<tag ${m[1]}>`;
    const relAttr = extractAttr(tag, 'rel');
    if (relAttr && !['icon', 'apple-touch-icon', 'preload'].includes(relAttr)) continue;
    const src = extractAttr(tag, 'src') || extractAttr(tag, 'href');
    if (!src || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) continue;
    const baseDir = dirname(relPath);
    const resolved = normalize(baseDir === '.' ? src : join(baseDir, src)).replaceAll('\\', '/');
    if (!existsSync(join(DOCS, resolved))) fail(`${relPath}: missing asset "${src}" -> ${resolved}`);
  }

  for (const m of html.matchAll(/url\(['"]?([^'")]+)['"]?\)/gi)) {
    const src = m[1].trim();
    if (!src || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) continue;
    const baseDir = dirname(relPath);
    const resolved = normalize(baseDir === '.' ? src : join(baseDir, src)).replaceAll('\\', '/');
    if (!existsSync(join(DOCS, resolved))) fail(`${relPath}: missing CSS url "${src}" -> ${resolved}`);
  }
}

// 3. Bidirectional hreflang check
for (const [url, info] of pageInfo.entries()) {
  for (const [lang, altUrl] of info.alts.entries()) {
    if (lang === 'x-default') {
      if (!pageInfo.has(altUrl)) fail(`${info.relPath}: x-default target missing: ${altUrl}`);
      continue;
    }
    const target = pageInfo.get(altUrl);
    if (!target) fail(`${info.relPath}: hreflang target missing: ${altUrl}`);
    else if (target.alts.get(info.htmlLang) !== url) fail(`${info.relPath}: non-reciprocal hreflang with ${target.relPath}`);
  }
}

// 4. Sitemap checks
if (existsSync(join(DOCS, 'sitemap.xml'))) {
  const idx = readFileSync(join(DOCS, 'sitemap.xml'), 'utf8');
  for (const s of SITE.subSitemaps) {
    if (!idx.includes(`<loc>${s.loc}</loc>`)) fail(`sitemap.xml index missing ${s.loc}`);
  }
}
if (existsSync(join(DOCS, 'sitemap-hub.xml'))) {
  const hubMap = readFileSync(join(DOCS, 'sitemap-hub.xml'), 'utf8');
  for (const canonical of pageInfo.keys()) {
    if (!hubMap.includes(`<loc>${canonical}</loc>`)) fail(`sitemap-hub.xml missing ${canonical}`);
  }
}

// 5. Public repo hygiene check
const localPathPattern = new RegExp('/Us' + 'ers/', 'i');
const gmailPattern = new RegExp('@gma' + 'il\\.com', 'i');
for (const dir of ['src', 'scripts', 'docs']) {
  for (const f of walkFiles(join(ROOT, dir))) {
    if (/\.(png|webp|woff2|ico)$/i.test(f)) continue;
    const txt = readFileSync(f, 'utf8');
    if (localPathPattern.test(txt)) fail(`Local machine path leaked in ${relative(ROOT, f)}`);
    if (gmailPattern.test(txt)) fail(`Personal gmail address leaked in ${relative(ROOT, f)}`);
  }
}

console.log(`Checked ${htmlFiles.length} HTML file(s), ${pageInfo.size} indexable page(s).`);
if (errors.length) {
  console.error('Errors:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}
console.log('ALL CHECKS PASSED');
