# xlabcompany.github.io

Bilingual (English and Vietnamese) developer hub for [XLAB Technology and Solutions Company Limited](https://xlabcompany.com/), indexing public documentation portals and repositories across Robindocs, Duo Clone, and XCloudPhone.

## Building and checking

Zero external dependencies are required to build and validate `docs/`:

```sh
node src/build.mjs
node scripts/check-site.mjs
```

To re-render `src/assets/og.png` and `src/assets/og-vi.png` (`1200x630`):

```sh
PLAYWRIGHT_PATH=/path/to/node_modules/playwright node scripts/render-og.mjs
```

## Publishing

GitHub Pages serves `docs/` from the `main` branch at <https://xlabcompany.github.io/>. Sub-sites under `/duoclone/` and `/robindocs/` remain in their own repositories (`XLABCOMPANY/duoclone` and `XLABCOMPANY/robindocs`).

Fonts in `docs/assets/fonts/` (Fraunces Variable and Be Vietnam Pro) are bundled under the SIL Open Font License 1.1 (`docs/assets/fonts/LICENSES.txt`).

© XLAB Technology and Solutions Company Limited. All rights reserved.
