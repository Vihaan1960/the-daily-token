// Procedural textures, described as SVG (feTurbulence). `npm run assets` bakes them into
// src/assets/textures/, so the app never computes noise while it is opening.
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

const noise = (id, freq, octaves, seed, matrix) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
     <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${octaves}" seed="${seed}" stitchTiles="stitch"/>
     <feColorMatrix type="matrix" values="${matrix}"/>
   </filter>`;
const layer = (id) => `<rect width="100%" height="100%" filter="url(#${id})"/>`;
/** Constant colour, alpha driven by the red noise channel: a = gain * R + bias. */
const tint = (r, g, b, gain, bias) =>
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

module.exports = [
  ['paper', PAPER, 512, 512],
  ['speck', SPECK, 512, 512],
  ['wood', WOOD, 1024, 1024],
  ['manila', MANILA, 256, 256],
];
