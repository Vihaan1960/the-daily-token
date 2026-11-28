/**
 * The fonts for page bitmaps, embedded. An SVG image cannot load fonts, and in the desktop app
 * the stylesheets come from file://, so script may not read their @font-face rules either. This
 * module (loaded only when a page is first rasterised, as its own chunk) carries the same
 * @font-face blocks the app uses, Latin and Latin-Extended subsets, with the font files inlined.
 * Same families, same weights, same unicode-ranges: the bitmap sets type exactly like the page.
 */
import mcCss from '@fontsource/manufacturing-consent/400.css?raw';
import pfCss from '@fontsource-variable/playfair-display/index.css?raw';
import pfItCss from '@fontsource-variable/playfair-display/wght-italic.css?raw';
import ssCss from '@fontsource-variable/source-serif-4/index.css?raw';
import ssItCss from '@fontsource-variable/source-serif-4/wght-italic.css?raw';
import osCss from '@fontsource-variable/oswald/index.css?raw';

import mc from '@fontsource/manufacturing-consent/files/manufacturing-consent-latin-400-normal.woff2?inline';
import mcX from '@fontsource/manufacturing-consent/files/manufacturing-consent-latin-ext-400-normal.woff2?inline';
import pf from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2?inline';
import pfX from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-normal.woff2?inline';
import pfIt from '@fontsource-variable/playfair-display/files/playfair-display-latin-wght-italic.woff2?inline';
import pfItX from '@fontsource-variable/playfair-display/files/playfair-display-latin-ext-wght-italic.woff2?inline';
import ss from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?inline';
import ssX from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-normal.woff2?inline';
import ssIt from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2?inline';
import ssItX from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-ext-wght-italic.woff2?inline';
import os from '@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2?inline';
import osX from '@fontsource-variable/oswald/files/oswald-latin-ext-wght-normal.woff2?inline';

const FILES: Record<string, string> = {
  'manufacturing-consent-latin-400-normal.woff2': mc,
  'manufacturing-consent-latin-ext-400-normal.woff2': mcX,
  'playfair-display-latin-wght-normal.woff2': pf,
  'playfair-display-latin-ext-wght-normal.woff2': pfX,
  'playfair-display-latin-wght-italic.woff2': pfIt,
  'playfair-display-latin-ext-wght-italic.woff2': pfItX,
  'source-serif-4-latin-wght-normal.woff2': ss,
  'source-serif-4-latin-ext-wght-normal.woff2': ssX,
  'source-serif-4-latin-wght-italic.woff2': ssIt,
  'source-serif-4-latin-ext-wght-italic.woff2': ssItX,
  'oswald-latin-wght-normal.woff2': os,
  'oswald-latin-ext-wght-normal.woff2': osX,
};

/** @font-face blocks for the embedded subsets, with each src pointing at the inlined file. */
export const fontCss: string = [mcCss, pfCss, pfItCss, ssCss, ssItCss, osCss]
  .flatMap((css) => css.match(/@font-face\s*{[^}]*}/g) ?? [])
  .flatMap((block) => {
    const file = /url\(\.\/files\/([^)]+\.woff2)\)/.exec(block)?.[1];
    const data = file && FILES[file];
    if (!data) return []; // other subsets (Cyrillic, Greek, Vietnamese) are not embedded
    return [block.replace(/src:[^;]+;/, `src: url("${data}") format('woff2');`)];
  })
  .join('\n');
