/**
 * Page → bitmap. The page-turn bends a picture of the page on a WebGL mesh, so each page is
 * rasterised once while idle: its DOM is serialised into an SVG <foreignObject> together with
 * the stylesheets, the fonts and the paper textures (all inlined as data: URLs, because an SVG
 * image may not load anything external), drawn into a canvas, and handed to WebGL.
 * The live DOM page is swapped back in at rest, so text stays sharp and links keep working.
 */
import { PAGE_H, PAGE_W } from '../tokens';

const toDataUrl = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });

const inline = async (url: string, base: string) => {
  try {
    return await toDataUrl(await (await fetch(new URL(url, base))).blob());
  } catch {
    return url;
  }
};

let cssPromise: Promise<string> | null = null;

/** Every stylesheet's text with font and image URLs inlined (fonts limited to the latin subsets in use). */
function collectCss(): Promise<string> {
  cssPromise ??= (async () => {
    const parts: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      const base = sheet.href ?? document.baseURI;
      for (const rule of Array.from(rules)) {
        let text = rule.cssText;
        if (rule instanceof CSSFontFaceRule) {
          const range = rule.style.getPropertyValue('unicode-range');
          if (range && !/U\+0-FF|U\+0000-00FF/i.test(range)) continue; // latin only
        }
        const urls = [...text.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:') && !u.startsWith('#'));
        for (const u of new Set(urls)) text = text.split(u).join(await inline(u, base));
        parts.push(text);
      }
    }
    return parts.join('\n');
  })();
  return cssPromise;
}

let varsPromise: Promise<string> | null = null;

/** The generated paper textures live in blob: URLs on :root; an SVG image needs data: URLs. */
function collectVars(): Promise<string> {
  varsPromise ??= (async () => {
    const root = getComputedStyle(document.documentElement);
    const decls: string[] = [];
    for (const name of ['--tx-paper', '--tx-aging', '--tx-speck']) {
      const v = root.getPropertyValue(name).trim();
      const m = /url\("?([^")]+)"?\)/.exec(v);
      if (m) decls.push(`${name}: url("${await inline(m[1], document.baseURI)}");`);
    }
    for (let i = 0; i < root.length; i++) {
      const n = root[i];
      if (n.startsWith('--') && !n.startsWith('--tx-')) decls.push(`${n}: ${root.getPropertyValue(n)};`);
    }
    return `:root, .raster { ${decls.join(' ')} }`;
  })();
  return varsPromise;
}

/** Warms the caches (call while idle so the first turn is not the slow one). */
export const prepareRaster = () => Promise.all([collectCss(), collectVars()]).then(() => undefined);

/**
 * Renders a laid-out `.page` element to a canvas of PAGE_W×PAGE_H × scale pixels.
 * The element is cloned, so the original keeps its own transforms.
 */
export async function rasterPage(page: HTMLElement, scale: number): Promise<HTMLCanvasElement> {
  const [css, vars] = await Promise.all([collectCss(), collectVars()]);
  const defs = document.querySelector('svg defs')?.parentElement?.outerHTML ?? '';
  const clone = page.cloneNode(true) as HTMLElement;
  const html = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE_W}" height="${PAGE_H}"><foreignObject x="0" y="0" width="${PAGE_W}" height="${PAGE_H}"><div xmlns="http://www.w3.org/1999/xhtml" class="raster" style="width:${PAGE_W}px;height:${PAGE_H}px;position:relative"><style>${css.replace(/<\/style/gi, '<\\/style')}\n${vars}</style>${defs}${html}</div></foreignObject></svg>`;
  // data: (not blob:) so drawing it leaves the canvas untainted and WebGL may upload it
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(PAGE_W * scale);
    canvas.height = Math.round(PAGE_H * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
}
