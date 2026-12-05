/**
 * @file Deterministic 1200x630 Open Graph PNG generator for xlabcompany.github.io.
 * 💡 WHY: Renders crisp EN and VI social cards using XLAB's official SVG mark and bundled
 *    SIL OFL 1.1 fonts (Fraunces Variable + Be Vietnam Pro) without hardcoding machine paths.
 * Run: `PLAYWRIGHT_PATH=/path/to/node_modules/playwright node scripts/render-og.mjs`
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const require = createRequire(import.meta.url);
const playwrightPath = process.env.PLAYWRIGHT_PATH || 'playwright';
const { chromium } = require(playwrightPath);

const markSvg = readFileSync(join(ROOT, 'src/assets/xlab-mark.svg'), 'utf8');
const frauncesLatin = readFileSync(join(ROOT, 'src/assets/fonts/fraunces-latin.woff2')).toString('base64');
const frauncesVi = readFileSync(join(ROOT, 'src/assets/fonts/fraunces-vietnamese.woff2')).toString('base64');
const body400 = readFileSync(join(ROOT, 'src/assets/fonts/be-vietnam-pro-400.woff2')).toString('base64');
const body600 = readFileSync(join(ROOT, 'src/assets/fonts/be-vietnam-pro-600.woff2')).toString('base64');

const CARDS = [
  {
    file: 'og.png',
    lang: 'en',
    title: 'XLAB on GitHub',
    subtitle: 'Developer portals, architecture notes, and public tooling for Robindocs, Duo Clone, and XCloudPhone.',
    pills: ['Robindocs', 'Duo Clone', 'XCloudPhone'],
    foot: 'xlabcompany.github.io · XLAB Technology and Solutions Co., Ltd',
  },
  {
    file: 'og-vi.png',
    lang: 'vi',
    title: 'XLAB trên GitHub',
    subtitle: 'Cổng tài liệu kỹ thuật, nhật ký phát hành và kho mã công khai cho Robindocs, Duo Clone và XCloudPhone.',
    pills: ['Robindocs', 'Duo Clone', 'XCloudPhone'],
    foot: 'xlabcompany.github.io/vi/ · XLAB Co., Ltd',
  },
];

function cardHtml(c) {
  return `<!doctype html>
<html lang="${c.lang}">
<head>
<meta charset="utf-8">
<style>
  @font-face {
    font-family: 'Fraunces Variable';
    font-weight: 100 900;
    src: url('data:font/woff2;base64,${frauncesVi}') format('woff2-variations');
    unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;
  }
  @font-face {
    font-family: 'Fraunces Variable';
    font-weight: 100 900;
    src: url('data:font/woff2;base64,${frauncesLatin}') format('woff2-variations');
  }
  @font-face {
    font-family: 'Be Vietnam Pro';
    font-weight: 400;
    src: url('data:font/woff2;base64,${body400}') format('woff2');
  }
  @font-face {
    font-family: 'Be Vietnam Pro';
    font-weight: 600;
    src: url('data:font/woff2;base64,${body600}') format('woff2');
  }
  * { box-sizing: border-box; margin: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    background: #070a09;
    color: #ece9e2;
    font-family: 'Be Vietnam Pro', system-ui, sans-serif;
    overflow: hidden;
  }
  .card {
    width: 1200px;
    height: 630px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 68px 80px 54px;
    background: #070a09;
    position: relative;
  }
  .top-rule {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 6px;
    background: #34d399;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .mark {
    width: 64px;
    height: 64px;
    border-radius: 12px;
    overflow: hidden;
    flex: none;
  }
  .mark svg {
    width: 64px;
    height: 64px;
    display: block;
  }
  .brand-name {
    font-family: 'Fraunces Variable', Georgia, serif;
    font-weight: 600;
    font-size: 40px;
    letter-spacing: -0.02em;
    color: #ece9e2;
  }
  .main {
    max-width: 980px;
  }
  h1 {
    font-family: 'Fraunces Variable', Georgia, serif;
    font-weight: 500;
    font-size: 68px;
    line-height: 1.08;
    letter-spacing: -0.025em;
    color: #ece9e2;
    margin-bottom: 22px;
  }
  .desc {
    font-size: 27px;
    line-height: 1.45;
    color: #adc2ba;
    max-width: 920px;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding-top: 26px;
    border-top: 1px solid rgba(236, 233, 226, 0.18);
    font-size: 19px;
    color: #adc2ba;
  }
  .pills {
    display: flex;
    gap: 10px;
    flex-shrink: 0;
  }
  .pill {
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid rgba(52, 211, 153, 0.45);
    background: #0d1512;
    color: #ece9e2;
    font-size: 16px;
    font-weight: 600;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="top-rule"></div>
    <div class="brand-row">
      <div class="mark">${markSvg}</div>
      <div class="brand-name">XLAB</div>
    </div>
    <div class="main">
      <h1>${c.title}</h1>
      <p class="desc">${c.subtitle}</p>
    </div>
    <div class="foot">
      <div>${c.foot}</div>
      <div class="pills">${c.pills.map((p) => `<span class="pill">${p}</span>`).join('')}</div>
    </div>
  </div>
</body>
</html>`;
}

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const card of CARDS) {
    await page.setContent(cardHtml(card), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ type: 'png' });
    writeFileSync(join(ROOT, 'src/assets', card.file), png);
    writeFileSync(join(ROOT, 'docs/assets', card.file), png);
    console.log(`Rendered src/assets/${card.file} & docs/assets/${card.file} (1200x630)`);
  }
} finally {
  await browser.close();
}
