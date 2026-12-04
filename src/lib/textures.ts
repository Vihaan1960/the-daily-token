/** Paper, print speckle, wood and manila: baked once by `npm run assets` (scripts/texture-svgs.cjs). */
import paper from '../assets/textures/paper.webp?inline';
import speck from '../assets/textures/speck.webp?inline';
import wood from '../assets/textures/wood.webp';
import manila from '../assets/textures/manila.webp';

/** data: copies for the page rasteriser (an SVG image cannot load file: or blob: URLs untainted). */
export const textureData: Record<string, string> = { '--tx-paper': paper, '--tx-speck': speck };

/** A short blob: URL for CSS: a huge data: URL in a custom property slows every style recalculation. */
function blobUrl(data: string): string {
  if (!data.startsWith('data:')) return data;
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
}

let built: Promise<void> | null = null;

/** Hands the textures to CSS and decodes them off the main thread, before anything shows them. */
export function buildTextures(): Promise<void> {
  built ??= (async () => {
    const jobs: [string, string][] = [
      ['--tx-paper', paper],
      ['--tx-speck', speck],
      ['--tx-wood', wood],
      ['--tx-manila', manila],
    ];
    await Promise.all(
      jobs.map(async ([name, source]) => {
        const url = blobUrl(source);
        document.documentElement.style.setProperty(name, `url("${url}")`);
        const img = new Image();
        img.src = url;
        await img.decode().catch(() => {}); // a missing texture degrades to flat colour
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
