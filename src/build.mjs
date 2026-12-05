/**
 * @file Zero-dependency static site generator for https://xlabcompany.github.io/.
 * 💡 WHY: Builds bilingual EN (`/`) and VI (`/vi/`) hub pages into `docs/` with consistent
 *    Entity `@id` stubs, bidirectional hreflang, root robots.txt allowing AI bots,
 *    sitemap index covering `/duoclone/` and `/robindocs/`, IndexNow key file, and llms.txt.
 * Run: `node src/build.mjs`
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES, PLAY_APPS, REPOS, SITE } from './content.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const DOCS = join(ROOT, 'docs');

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/;}/g, '}')
    .replace(/@media\(/g, '@media (')
    .trim();
}

function writeOut(relPath, content) {
  const full = join(DOCS, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
}

function playUrlFor(appId, campaign, content) {
  const base = PLAY_APPS[appId];
  const ref = `utm_source=xlabcompany.github.io&utm_medium=web&utm_campaign=${campaign}&utm_content=${content}`;
  return `${base}&referrer=${encodeURIComponent(ref)}`;
}

function pageUrl(prefix) {
  return prefix ? `${SITE.url}${prefix}/` : SITE.url;
}

function relPrefix(prefix) {
  return prefix ? '../' : '';
}

function buildJsonLd(loc) {
  const canonical = pageUrl(loc.prefix);

  // Reference stub only; full Organization Entity Home lives at https://xlabcompany.com/#organization.
  const orgStub = {
    '@type': 'Organization',
    '@id': SITE.orgId,
    name: 'XLAB',
    url: SITE.orgUrl,
  };

  const websiteNode = {
    '@type': 'WebSite',
    '@id': SITE.websiteId,
    url: SITE.url,
    name: loc.siteName,
    inLanguage: ['en', 'vi'],
    publisher: { '@id': SITE.orgId },
    about: { '@id': SITE.orgId },
  };

  const listId = `${canonical}#projects`;
  const collectionNode = {
    '@type': 'CollectionPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: loc.title,
    description: loc.description,
    inLanguage: loc.htmlLang,
    isPartOf: { '@id': SITE.websiteId },
    about: { '@id': SITE.orgId },
    mainEntity: { '@id': listId },
  };

  const itemListNode = {
    '@type': 'ItemList',
    '@id': listId,
    name: loc.portalsHeading,
    itemListElement: loc.projects.map((proj, idx) => {
      const productRef = {
        '@type': proj.appType,
        '@id': proj.appId,
        name: proj.name,
        applicationCategory: proj.appCategory,
        operatingSystem: proj.appOs,
        url: proj.links[0].href,
        author: { '@id': SITE.orgId },
      };

      const item =
        proj.slug === 'xcloudphone'
          ? {
              '@type': 'SoftwareSourceCode',
              name: proj.portalName,
              url: proj.portalUrl,
              codeRepository: proj.portalUrl,
              programmingLanguage: 'Python',
              author: { '@id': SITE.orgId },
              about: productRef,
            }
          : {
              '@type': 'WebSite',
              name: proj.portalName,
              url: proj.portalUrl,
              publisher: { '@id': SITE.orgId },
              about: productRef,
            };

      return {
        '@type': 'ListItem',
        position: idx + 1,
        item,
      };
    }),
  };

  return JSON.stringify(
    { '@context': 'https://schema.org', '@graph': [orgStub, websiteNode, collectionNode, itemListNode] },
    null,
    2
  );
}

function renderProjectRow(loc, proj) {
  const rel = relPrefix(loc.prefix);
  const campaign = loc.code === 'vi' ? 'hub_vi' : 'hub_en';
  const linksHtml = proj.links
    .map(
      (item) => `<li><span class="link-tag">${esc(item.label)}</span><a href="${esc(item.href)}">${esc(item.anchor)}</a></li>`
    )
    .join('\n');
  const playHtml =
    proj.playId && proj.playLabel
      ? `\n<li><span class="link-tag">Google Play</span><a href="${esc(playUrlFor(proj.playId, campaign, proj.slug))}">${esc(proj.playLabel)}</a></li>`
      : '';

  return `<article class="project-row" style="--accent:${esc(proj.accent)}">
  <div>
    <div class="project-id">
      <img class="project-icon" src="${esc(rel)}assets/${esc(proj.icon)}" width="48" height="48" alt="" aria-hidden="true">
      <h3>${esc(proj.name)}</h3>
    </div>
    <p class="project-stack">${esc(proj.stack)}</p>
  </div>
  <div class="project-body">
    <p>${esc(proj.summary)}</p>
    <ul class="link-list">
      ${linksHtml}${playHtml}
    </ul>
  </div>
</article>`;
}

function renderRepoRow(row) {
  return `<tr>
  <td><a href="${esc(row.repoUrl)}">${esc(row.repoAnchor)}</a></td>
  <td>${esc(row.role)}</td>
  <td>${esc(row.stack)}</td>
  <td><a href="${esc(row.liveHref)}">${esc(row.liveAnchor)}</a></td>
</tr>`;
}

function renderAboutItem(item) {
  let ddInner = esc(item.dd);
  if (item.mailto) {
    ddInner = `<a href="${esc(item.mailto)}">${esc(item.dd)}</a>`;
  } else if (item.linkHref && item.linkAnchor) {
    const prefix = item.dt === 'Tax ID' || item.dt === 'Mã số thuế' ? `<span class="num">${esc(item.dd)}</span> · ` : '';
    ddInner = `${prefix}<a href="${esc(item.linkHref)}">${esc(item.linkAnchor)}</a>`;
  }
  return `<div class="fact-row">
  <dt>${esc(item.dt)}</dt>
  <dd>${ddInner}</dd>
</div>`;
}

function renderPage(loc, minCss) {
  const rel = relPrefix(loc.prefix);
  const canonical = pageUrl(loc.prefix);
  const ogUrl = `${SITE.url}assets/${loc.ogImage}`;
  const scopedCss = minCss.replaceAll("url('fonts/", `url('${rel}assets/fonts/`);
  const preloadVi =
    loc.code === 'vi'
      ? `\n<link rel="preload" href="${esc(rel)}assets/fonts/fraunces-vietnamese.woff2" as="font" type="font/woff2" crossorigin>`
      : '';

  const projectsHtml = loc.projects.map((p) => renderProjectRow(loc, p)).join('\n');
  const reposHtml = loc.repoRows.map(renderRepoRow).join('\n');
  const aboutHtml = loc.aboutItems.map(renderAboutItem).join('\n');

  return `<!doctype html>
<html lang="${esc(loc.htmlLang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(loc.title)}</title>
<meta name="description" content="${esc(loc.description)}">
<link rel="canonical" href="${esc(canonical)}">
<link rel="alternate" hreflang="en" href="${esc(SITE.url)}">
<link rel="alternate" hreflang="vi" href="${esc(`${SITE.url}vi/`)}">
<link rel="alternate" hreflang="x-default" href="${esc(SITE.url)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#070a09">
<meta name="author" content="${esc(loc.authorMeta)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(loc.siteName)}">
<meta property="og:title" content="${esc(loc.title)}">
<meta property="og:description" content="${esc(loc.description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogUrl)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(loc.ogImageAlt)}">
<meta property="og:locale" content="${esc(loc.ogLocale)}">
<meta property="og:locale:alternate" content="${esc(loc.ogAltLocale)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(loc.title)}">
<meta name="twitter:description" content="${esc(loc.description)}">
<meta name="twitter:image" content="${esc(ogUrl)}">
<link rel="icon" type="image/svg+xml" href="${esc(rel)}assets/xlab-mark.svg">
<link rel="icon" type="image/png" sizes="32x32" href="${esc(rel)}assets/icon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="${esc(rel)}assets/apple-touch-icon.png">
<link rel="preload" href="${esc(rel)}assets/fonts/fraunces-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${esc(rel)}assets/fonts/be-vietnam-pro-400.woff2" as="font" type="font/woff2" crossorigin>${preloadVi}
<link rel="sitemap" type="application/xml" href="${esc(SITE.url)}sitemap.xml">
<style>${scopedCss}</style>
<script type="application/ld+json">
${buildJsonLd(loc)}
</script>
</head>
<body>
<a class="skip" href="#main">${esc(loc.skipText)}</a>
<header class="site-head">
  <div class="wrap head-row">
    <a class="brand" href="${esc(rel || './')}">
      <img class="brand-mark" src="${esc(rel)}assets/xlab-mark.svg" width="32" height="32" alt="">
      <span class="brand-text"><strong>XLAB</strong><span>${esc(loc.brandTag)}</span></span>
    </a>
    <nav class="nav" aria-label="${esc(loc.navAria)}">
      <a href="#projects">${esc(loc.nav.portals)}</a>
      <a href="#repositories">${esc(loc.nav.repos)}</a>
      <a href="#about">${esc(loc.nav.about)}</a>
      <a class="lang-link" href="${esc(loc.switchHref)}" hreflang="${esc(loc.code === 'en' ? 'vi' : 'en')}">${esc(loc.switchLabel)}</a>
    </nav>
  </div>
</header>
<main id="main">
  <section class="hero">
    <div class="wrap">
      <h1>${esc(loc.h1)}</h1>
      <p class="lead"><strong>${esc(loc.leadStrong)}</strong>${esc(loc.leadTail)}</p>
      <div class="action-row">
        <a class="btn btn-primary" href="#projects">${esc(loc.ctaPrimary)}</a>
        <a class="btn btn-secondary" href="#repositories">${esc(loc.ctaSecondary)}</a>
      </div>
    </div>
  </section>

  <section class="section" id="projects" aria-labelledby="projects-h">
    <div class="wrap">
      <h2 id="projects-h">${esc(loc.portalsHeading)}</h2>
      <p class="sec-intro">${esc(loc.portalsIntro)}</p>
      <div class="project-list">
        ${projectsHtml}
      </div>
    </div>
  </section>

  <section class="section" id="repositories" aria-labelledby="repos-h">
    <div class="wrap">
      <h2 id="repos-h">${esc(loc.reposHeading)}</h2>
      <p class="sec-intro">${esc(loc.reposIntro)}</p>
      <div class="table-wrap" tabindex="0" role="region" aria-labelledby="repos-h">
        <table>
          <caption>${esc(loc.repoTableCaption)}</caption>
          <thead>
            <tr>${loc.repoHeaders.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${reposHtml}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section class="section" id="about" aria-labelledby="about-h">
    <div class="wrap">
      <h2 id="about-h">${esc(loc.aboutHeading)}</h2>
      <p class="sec-intro">${esc(loc.aboutIntro)}</p>
      <dl class="facts">
        ${aboutHtml}
      </dl>
    </div>
  </section>
</main>
<footer class="site-foot">
  <div class="wrap foot-row">
    <p>${esc(loc.footerCopy)}</p>
    <nav class="foot-nav" aria-label="${esc(loc.footerNavAria)}">
      <a href="${esc(loc.footerCorpHref)}">${esc(loc.footerCorpAnchor)}</a>
      <a href="${esc(SITE.githubOrg)}">${esc(loc.footerOrgAnchor)}</a>
      <a href="${esc(rel)}llms.txt">${esc(loc.footerLlmsLabel)}</a>
      <a href="${esc(rel)}sitemap.xml">${esc(loc.footerSitemapLabel)}</a>
    </nav>
  </div>
</footer>
</body>
</html>
`;
}

function render404(minCss) {
  const en = LOCALES.en;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found — XLAB on GitHub</title>
<meta name="description" content="The requested page on xlabcompany.github.io could not be found.">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#070a09">
<link rel="icon" type="image/svg+xml" href="${SITE.url}assets/xlab-mark.svg">
<link rel="icon" type="image/png" sizes="32x32" href="${SITE.url}assets/icon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="${SITE.url}assets/apple-touch-icon.png">
<style>${minCss.replaceAll("url('fonts/", `url('${SITE.url}assets/fonts/`)}</style>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<header class="site-head">
  <div class="wrap head-row">
    <a class="brand" href="${SITE.url}">
      <img class="brand-mark" src="${SITE.url}assets/xlab-mark.svg" width="32" height="32" alt="">
      <span class="brand-text"><strong>XLAB</strong><span>Developer Hub</span></span>
    </a>
  </div>
</header>
<main id="main">
  <section class="hero">
    <div class="wrap">
      <h1>Page not found</h1>
      <p class="lead">The requested URL on xlabcompany.github.io does not exist. Return to the English or Vietnamese XLAB GitHub hub.</p>
      <div class="action-row">
        <a class="btn btn-primary" href="${SITE.url}">English hub</a>
        <a class="btn btn-secondary" href="${SITE.url}vi/">Trang tiếng Việt</a>
      </div>
    </div>
  </section>
</main>
<footer class="site-foot">
  <div class="wrap foot-row">
    <p>${esc(en.footerCopy)}</p>
    <nav class="foot-nav" aria-label="Footer navigation">
      <a href="${SITE.url}">English hub</a>
      <a href="${SITE.url}vi/">Trang tiếng Việt</a>
    </nav>
  </div>
</footer>
</body>
</html>
`;
}

function buildRobotsTxt() {
  const bots = [
    '*',
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'Claude-User',
    'PerplexityBot',
    'Perplexity-User',
    'Google-Extended',
    'Applebot-Extended',
    'CCBot',
  ];
  return (
    bots.map((b) => `User-agent: ${b}\nAllow: /`).join('\n\n') + `\n\nSitemap: ${SITE.url}sitemap.xml\n`
  );
}

function buildSitemapIndex() {
  const entries = SITE.subSitemaps
    .map((s) => `  <sitemap>\n    <loc>${esc(s.loc)}</loc>\n    <lastmod>${esc(s.lastmod)}</lastmod>\n  </sitemap>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`;
}

function buildHubSitemap() {
  const alts = [
    `    <xhtml:link rel="alternate" hreflang="en" href="${SITE.url}"/>`,
    `    <xhtml:link rel="alternate" hreflang="vi" href="${SITE.url}vi/"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url}"/>`,
  ].join('\n');
  const locs = [SITE.url, `${SITE.url}vi/`]
    .map((loc) => `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${SITE.lastUpdated}</lastmod>\n${alts}\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${locs}\n</urlset>\n`;
}

function buildLlmsTxt() {
  const en = LOCALES.en;
  const vi = LOCALES.vi;
  const projectLines = en.projects.map((p) => {
    const refs = p.links.map((l) => `${l.label}: ${l.href}`);
    if (p.playId && PLAY_APPS[p.playId]) refs.push(`Google Play: ${PLAY_APPS[p.playId]}`);
    return `- [${p.portalName}](${p.portalUrl}): ${p.summary} (${refs.join(' · ')})`;
  });

  const lines = [
    `# ${en.siteName}`,
    '',
    `> ${en.leadStrong}${en.leadTail}`,
    '',
    `- Corporate Website: ${SITE.orgUrl}`,
    `- GitHub Organization: ${SITE.githubOrg}`,
    `- Hub (${en.code}): ${SITE.url} — ${en.title}`,
    `- Hub (${vi.code}): ${SITE.url}vi/ — ${vi.title}`,
    `- Tax ID: ${SITE.taxId} (${SITE.registryUrl})`,
    `- Contact: ${SITE.email}`,
    '',
    '## Developer Portals & Product Pages',
    '',
    ...projectLines,
    '',
    '## Public Repositories',
    '',
    ...REPOS.map((r) => `- ${r.url}`),
    '',
    '## Sitemaps',
    '',
    `- ${SITE.url}sitemap.xml`,
    `- ${SITE.url}sitemap-hub.xml`,
    '',
  ];
  return lines.join('\n');
}

function build() {
  let savedOg = null;
  let savedOgVi = null;
  try {
    savedOg = readFileSync(join(DOCS, 'assets/og.png'));
  } catch {}
  try {
    savedOgVi = readFileSync(join(DOCS, 'assets/og-vi.png'));
  } catch {}

  rmSync(DOCS, { recursive: true, force: true });
  mkdirSync(DOCS, { recursive: true });
  cpSync(join(HERE, 'assets'), join(DOCS, 'assets'), { recursive: true });
  if (savedOg) writeOut('assets/og.png', savedOg);
  if (savedOgVi) writeOut('assets/og-vi.png', savedOgVi);

  const minCss = minifyCss(readFileSync(join(HERE, 'styles.css'), 'utf8'));

  writeOut('.nojekyll', '');
  writeOut(`${SITE.indexNowKey}.txt`, SITE.indexNowKey);
  writeOut('robots.txt', buildRobotsTxt());
  writeOut('sitemap.xml', buildSitemapIndex());
  writeOut('sitemap-hub.xml', buildHubSitemap());
  writeOut('llms.txt', buildLlmsTxt());
  writeOut('index.html', renderPage(LOCALES.en, minCss));
  writeOut('vi/index.html', renderPage(LOCALES.vi, minCss));
  writeOut('404.html', render404(minCss));

  console.log('Built docs/ (en, vi, 404, robots.txt, sitemap index, sitemap-hub.xml, llms.txt, IndexNow key).');
}

build();
