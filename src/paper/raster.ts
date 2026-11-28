/**
 * Page → bitmap. The page-turn bends a picture of the page on a WebGL mesh, so each page is
 * rasterised once while idle: its DOM is serialised into an SVG <foreignObject> together with
 * the stylesheets, the fonts and the paper textures (all inlined as data: URLs, because an SVG
 * image may not load anything external), drawn into a canvas, and handed to WebGL.
 * The live DOM page is swapped back in at rest, so text stays sharp and links keep working.
 */
import { PAGE_H, PAGE_W } from '../tokens';
import { textureData } from '../lib/textures';
import baseCss from '../styles/base.css?raw';
import paperCss from '../styles/paper.css?raw';

let cssPromise: Promise<string> | null = null;

/**
 * The page's CSS for the bitmap, from the stylesheets' SOURCE text (bundled with ?raw), never
 * from rule.cssText: Chromium re-serialises a `font:` shorthand that uses var() followed by a
 * `font-*` property as empty longhands. Fonts are embedded by ./rasterFonts (Latin and
 * Latin-Extended, which carries characters such as ₹ and €), because neither an SVG image nor
 * a script reading file:// stylesheets can reach the app's own @font-face files.
 */
function collectCss(): Promise<string> {
  // __rasterNoFonts: test hook (scripts/drive/raster-check.cjs, DT_BREAK) that reproduces the old missing-fonts bug
  const noFonts = (window as unknown as { __rasterNoFonts?: boolean }).__rasterNoFonts;
  cssPromise ??= import('./rasterFonts').then(({ fontCss }) => [noFonts ? '' : fontCss, baseCss, paperCss].join(String.fromCharCode(10)));
  return cssPromise;
}

let varsPromise: Promise<string> | null = null;

/** Tokens live on :root as inline custom properties; copy them in (textures excepted, see below). */
function collectVars(): Promise<string> {
  varsPromise ??= (async () => {
    const root = getComputedStyle(document.documentElement);
    const decls: string[] = [];
    for (let i = 0; i < root.length; i++) {
      const n = root[i];
      if (n.startsWith('--') && !n.startsWith('--tx-')) decls.push(`${n}: ${root.getPropertyValue(n)};`);
    }
    // The paper textures are painted straight onto the canvas; the SVG passes carry ink or wear.
    return `:root, .raster { ${decls.join(' ')} --tx-paper: none; --tx-aging: none; --tx-speck: none; }
.raster .page { background: transparent !important; }
.raster .page__paper { display: none !important; }
.raster .page__ink { mix-blend-mode: normal !important; }
.raster--ink .page__wear { display: none !important; }
.raster--wear .page__ink { visibility: hidden !important; }`;
  })();
  return varsPromise;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
function texture(name: string): Promise<HTMLImageElement | null> {
  let p = images.get(name);
  if (!p) {
    p = (async () => {
      const v = textureData[name] ?? /url\("?([^")]+)"?\)/.exec(getComputedStyle(document.documentElement).getPropertyValue(name))?.[1];
      if (!v) return null;
      const img = new Image();
      img.src = v;
      try {
        await img.decode();
        return img;
      } catch {
        return null;
      }
    })();
    images.set(name, p);
  }
  return p;
}

/**
 * The paper itself, painted to match the page's CSS: base colour, fibre tile and, on the front
 * page only, ageing (mirrored on odd pages like .page--odd).
 */
async function paintPaper(ctx: CanvasRenderingContext2D, page: HTMLElement) {
  const [paper, aging] = await Promise.all([texture('--tx-paper'), texture('--tx-aging')]);
  const front = page.classList.contains('page--front');
  const paperLayer = page.querySelector<HTMLElement>('.page__paper');
  ctx.save();
  if (page.classList.contains('page--odd')) {
    ctx.translate(PAGE_W, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = getComputedStyle(page).backgroundColor || '#ebe2cd';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.globalAlpha = paperLayer ? Number(getComputedStyle(paperLayer).opacity) || 1 : 1;
  if (paper) {
    ctx.fillStyle = ctx.createPattern(paper, 'repeat')!;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  }
  if (aging && front) ctx.drawImage(aging, 0, 0, PAGE_W, PAGE_H);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export const prepareRaster = () => Promise.all([collectCss(), collectVars(), texture('--tx-paper'), texture('--tx-aging'), texture('--tx-speck')]).then(() => undefined);

/**
 * Renders a laid-out `.page` element to a canvas of PAGE_W×PAGE_H × scale pixels.
 * The element is cloned, so the original keeps its own transforms.
 */
const loadSvg = async (svg: string) => {
  const img = new Image();
  img.decoding = 'async';
  // data: (not blob:) so drawing it leaves the canvas untainted and WebGL may upload it
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  // Embedded fonts inside an SVG image can still be settling when decode() resolves; a
  // throw-away draw lays the text out, and a short wait lets the fonts finish first.
  const warm = document.createElement("canvas").getContext("2d");
  warm?.drawImage(img, 0, 0, 1, 1);
  await new Promise((r) => setTimeout(r, 60));
  return img;
};

/**
 * Renders a laid-out `.page` element to a canvas of PAGE_W×PAGE_H × scale pixels, composed in the
 * page's own layer order: paper → ink (multiplied, as .page__ink is) → speckle → wear (creases,
 * edge shading) laid over normally. The element is cloned; the original is untouched.
 */
export async function rasterPage(page: HTMLElement, scale: number): Promise<HTMLCanvasElement> {
  const [css, vars, speck] = await Promise.all([collectCss(), collectVars(), texture('--tx-speck')]);
  const defs = document.querySelector('svg defs')?.parentElement?.outerHTML ?? '';
  const html = new XMLSerializer().serializeToString(page.cloneNode(true));
  const svg = (pass: 'ink' | 'wear') =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W}" height="${PAGE_H}"><foreignObject x="0" y="0" width="${PAGE_W}" height="${PAGE_H}"><div xmlns="http://www.w3.org/1999/xhtml" class="raster raster--${pass}" style="width:${PAGE_W}px;height:${PAGE_H}px;position:relative"><style>${css.replace(/<\/style/gi, '<\\/style')}\n${vars}</style>${defs}${html}</div></foreignObject></svg>`;
  const [ink, wear] = await Promise.all([loadSvg(svg('ink')), loadSvg(svg('wear'))]);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(PAGE_W * scale);
  canvas.height = Math.round(PAGE_H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / PAGE_W, canvas.height / PAGE_H);
  await paintPaper(ctx, page);
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(ink, 0, 0, PAGE_W, PAGE_H);
  ctx.globalCompositeOperation = 'source-over';
  if (speck) {
    ctx.fillStyle = ctx.createPattern(speck, 'repeat')!;
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  }
  ctx.drawImage(wear, 0, 0, PAGE_W, PAGE_H);
  return canvas;
}
