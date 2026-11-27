/**
 * Procedural textures. Each is described as SVG (feTurbulence), rasterised ONCE to a PNG blob
 * during the intro, and then reused everywhere as a cheap CSS background.
 */
const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const noise = (id: string, freq: string, octaves: number, seed: number, matrix: string) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
     <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}" stitchTiles="stitch"/>
     <feColorMatrix type="matrix" values="${matrix}"/>
   </filter>`;
const layer = (id: string) => `<rect width="100%" height="100%" filter="url(#${id})"/>`;
/** Constant colour, alpha driven by the red noise channel: a = gain * R + bias. */
const tint = (r: number, g: number, b: number, gain: number, bias: number) =>
  `0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${gain} 0 0 0 ${bias}`;

const PAPER = svg(
  512,
  512,
  `<defs>
    ${noise('grain', '0.85', 3, 7, tint(0.34, 0.27, 0.16, 0.5, -0.17))}
    ${noise('tooth', '0.32', 2, 21, tint(1, 0.98, 0.9, 0.7, -0.28))}
    ${noise('fibH', '0.05 0.7', 2, 5, tint(0.3, 0.23, 0.13, 1.5, -0.98))}
    ${noise('fibV', '0.75 0.06', 2, 13, tint(0.98, 0.95, 0.86, 1.5, -0.96))}
  </defs>
  ${layer('grain')}${layer('tooth')}${layer('fibH')}${layer('fibV')}`,
);

/** Page-sized ageing: blotchy yellowing, darker at the edges, never symmetrical. */
const AGING = svg(
  550,
  850,
  `<defs>
    ${noise('blotch', '0.006 0.005', 3, 31, tint(0.62, 0.45, 0.16, 0.9, -0.36))}
    ${noise('damp', '0.014', 2, 9, tint(0.45, 0.33, 0.14, 0.55, -0.26))}
    <radialGradient id="edge" cx="48%" cy="46%" r="72%">
      <stop offset="0.55" stop-color="#9a6a1e" stop-opacity="0"/>
      <stop offset="0.86" stop-color="#9a6a1e" stop-opacity="0.13"/>
      <stop offset="1" stop-color="#7a4e12" stop-opacity="0.3"/>
    </radialGradient>
    <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.9" stop-color="#6d4a1a" stop-opacity="0"/>
      <stop offset="1" stop-color="#6d4a1a" stop-opacity="0.16"/>
    </linearGradient>
  </defs>
  ${layer('blotch')}${layer('damp')}
  <rect width="100%" height="100%" fill="url(#edge)"/><rect width="100%" height="100%" fill="url(#foot)"/>`,
);

/** Paper-coloured specks laid over the ink: dry patches and voids in the print. */
const SPECK = svg(
  512,
  512,
  `<defs>
    ${noise('void', '0.7', 2, 44, tint(0.92, 0.88, 0.79, 2.2, -1.28))}
    ${noise('wash', '0.035', 2, 3, tint(0.92, 0.88, 0.79, 0.5, -0.2))}
  </defs>${layer('void')}${layer('wash')}`,
);

const WOOD = svg(
  1024,
  1024,
  `<defs>
    ${noise('dark', '0.004 0.22', 4, 3, tint(0.07, 0.03, 0.015, 1.25, -0.5))}
    ${noise('light', '0.0025 0.09', 3, 11, tint(0.55, 0.3, 0.14, 0.9, -0.36))}
    ${noise('pore', '0.03 0.95', 2, 27, tint(0.05, 0.02, 0.01, 1.5, -0.68))}
    ${noise('figure', '0.0016 0.012', 2, 8, tint(0.62, 0.34, 0.15, 0.7, -0.27))}
  </defs>
  <rect width="100%" height="100%" fill="#34200f"/>
  ${layer('figure')}${layer('light')}${layer('dark')}${layer('pore')}`,
);

const MANILA = svg(
  256,
  256,
  `<defs>${noise('m', '0.7', 3, 17, tint(0.4, 0.28, 0.1, 0.5, -0.14))}${noise('mf', '0.02 0.7', 2, 6, tint(0.5, 0.36, 0.14, 1.6, -0.9))}</defs>${layer('m')}${layer('mf')}`,
);

/** data: copies of the paper textures, for the page rasteriser (an SVG image cannot load blob: URLs). */
export const textureData: Record<string, string> = {};
const KEEP_DATA = new Set(['--tx-paper', '--tx-aging', '--tx-speck']);

async function raster(markup: string, w: number, h: number, name = ''): Promise<string> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
  if (KEEP_DATA.has(name)) textureData[name] = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  return blob ? URL.createObjectURL(blob) : img.src;
}

let built: Promise<void> | null = null;

export function buildTextures(): Promise<void> {
  built ??= (async () => {
    const set = (name: string, url: string) => document.documentElement.style.setProperty(name, `url("${url}")`);
    const jobs: [string, string, number, number][] = [
      ['--tx-paper', PAPER, 512, 512],
      ['--tx-aging', AGING, 550, 850],
      ['--tx-speck', SPECK, 512, 512],
      ['--tx-wood', WOOD, 1024, 1024],
      ['--tx-manila', MANILA, 256, 256],
    ];
    await Promise.all(
      jobs.map(async ([name, markup, w, h]) => {
        try {
          set(name, await raster(markup, w, h, name));
        } catch {
          /* a missing texture degrades to flat colour; never block the app on it */
        }
      }),
    );
  })();
  return built;
}

const FONTS = [
  '400 60px "Manufacturing Consent"',
  '700 30px "Playfair Display Variable"',
  '900 30px "Playfair Display Variable"',
  'italic 400 30px "Playfair Display Variable"',
  'italic 700 30px "Playfair Display Variable"',
  '400 18px "Source Serif 4 Variable"',
  'italic 400 18px "Source Serif 4 Variable"',
  '600 18px "Source Serif 4 Variable"',
  '500 14px "Oswald Variable"',
];

export async function loadFonts(): Promise<void> {
  const sample = 'The Daily Token 0123456789 “quote”';
  await Promise.all(FONTS.map((f) => document.fonts.load(f, sample).catch(() => [])));
  await document.fonts.ready;
}
