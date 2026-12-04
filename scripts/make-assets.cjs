/**
 * Renders the app icon, favicon, link-preview image and the paper and wood textures.
 *   npm run assets   →  build/icon.png (1024²), public/favicon.png (64²), public/og.png (1200×630),
 *                       public/icons/*.png (installed phone app), src/assets/textures/*.webp
 * Runs inside Electron so the real fonts and an offscreen Chromium do the typesetting.
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const TEXTURES = require('./texture-svgs.cjs');

const ROOT = path.join(__dirname, '..');
const font = (p) => pathToFileURL(path.join(ROOT, 'node_modules', p)).href;
const FACES = `
@font-face { font-family: Black; src: url("${font('@fontsource/manufacturing-consent/files/manufacturing-consent-latin-400-normal.woff2')}"); }
@font-face { font-family: Head; font-weight: 400 900; src: url("${font('@fontsource-variable/playfair-display/files/playfair-display-latin-wght-normal.woff2')}"); }
@font-face { font-family: Sans; font-weight: 200 700; src: url("${font('@fontsource-variable/oswald/files/oswald-latin-wght-normal.woff2')}"); }
`;
const PAPER = '#ebe2cd';
const INK = '#1c1814';
const OXBLOOD = '#7b1e1e';
const grain = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35 0 0 0 0 0.27 0 0 0 0 0.15 0 0 0 0.16 0'/></filter><rect width='400' height='400' filter='url(#n)'/></svg>`,
)}")`;

const page = (w, h, body, css) => `<!doctype html><html><head><meta charset="utf-8"><style>
${FACES}
* { margin: 0; box-sizing: border-box; }
html, body { width: ${w}px; height: ${h}px; overflow: hidden; background: transparent; }
${css}
</style></head><body>${body}</body></html>`;

// `full`: edge to edge with the mark drawn smaller, for phones that cut the icon to their own shape
const ICON = (size, full = false) =>
  page(
    size,
    size,
    // A "DT" monogram, not a lone blackletter T (which would read as another paper's app icon).
    `<div class="tile"><div class="m"><div class="t">DT</div><i class="r1"></i><i class="r2"></i></div></div>`,
    `
.tile { position: absolute; inset: ${size * 0.06}px; border-radius: ${size * 0.2}px; background: ${grain}, radial-gradient(120% 90% at 40% 30%, #f4ecd9, ${PAPER} 55%, #d9cba8); box-shadow: inset 0 0 ${size * 0.06}px rgba(90, 60, 20, 0.35), 0 ${size * 0.02}px ${size * 0.04}px rgba(0,0,0,0.35); overflow: hidden; }
.t { position: absolute; left: 0; right: 0; top: ${size * 0.16}px; text-align: center; font: ${size * 0.47}px/1 Black; letter-spacing: -0.02em; color: ${INK}; }
.r1, .r2 { position: absolute; left: ${size * 0.17}px; right: ${size * 0.17}px; background: ${INK}; }
.r1 { bottom: ${size * 0.18}px; height: ${Math.max(2, size * 0.022)}px; }
.r2 { bottom: ${size * 0.14}px; height: ${Math.max(1, size * 0.008)}px; background: ${OXBLOOD}; }
.m { position: absolute; inset: 0; }
${full ? '.tile { inset: 0; border-radius: 0; box-shadow: none; } .m { transform: scale(0.82); }' : ''}
`,
  );

const OG = page(
  1200,
  630,
  `<div class="sheet">
    <div class="ears"><span>Late City Edition</span><span>Printed 5:00 a.m. IST</span></div>
    <div class="name">The Daily Token</div>
    <div class="rule"></div>
    <div class="date"><span>Vol. 1</span><span>All the Tokens Fit to Print</span><span>Free</span></div>
    <div class="rule thin"></div>
    <div class="deck">A daily broadsheet on artificial intelligence. Unfold it, read it, file it.</div>
  </div>`,
  `
body { background: #1d120a; }
.sheet { position: absolute; inset: 34px 46px; background: ${grain}, radial-gradient(130% 110% at 50% 40%, #f3ead6, ${PAPER} 55%, #d6c6a2); box-shadow: 0 18px 40px rgba(0,0,0,0.55); padding: 0 64px 10px; color: ${INK}; display: flex; flex-direction: column; justify-content: center; }
.ears { position: absolute; left: 64px; right: 64px; top: 44px; }
.ears { display: flex; justify-content: space-between; font: 500 15px/1 Sans; letter-spacing: 0.24em; text-transform: uppercase; opacity: 0.7; }
.name { margin-top: 26px; text-align: center; font: 140px/1 Black; white-space: nowrap; }
.rule { margin-top: 30px; border-top: 3px solid ${INK}; border-bottom: 1px solid ${INK}; height: 7px; }
.rule.thin { margin-top: 12px; border-top: 1px solid ${INK}; border-bottom: 0; height: 0; }
.date { display: flex; justify-content: space-between; margin-top: 12px; font: 500 16px/1 Sans; letter-spacing: 0.26em; text-transform: uppercase; }
.date span:nth-child(2) { font: italic 400 22px/1 Head; letter-spacing: 0.02em; text-transform: none; color: ${OXBLOOD}; }
.deck { margin-top: 52px; text-align: center; font: italic 400 30px/1.25 Head; opacity: 0.86; }
`,
);

// Windows can't be taller than the screen, so lay out at full size, show at half size
// (zoom 0.5) and capture at device scale 2: the PNG comes out at the full pixel size.
const DSF = 2;
app.commandLine.appendSwitch('force-device-scale-factor', String(DSF));

async function render(html, width, height, out, outSize = width) {
  html = html.replace('</style>', `html { zoom: ${1 / DSF}; }</style>`);
  const win = new BrowserWindow({ width: width / DSF, height: height / DSF, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  win.webContents.setFrameRate(1);
  const tmp = path.join(app.getPath('temp'), `dt-asset-${process.pid}-${width}x${height}.html`);
  fs.writeFileSync(tmp, html);
  await win.loadFile(tmp);
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => new Promise(r => setTimeout(r, 250)))');
  const img = await win.webContents.capturePage();
  const outH = Math.round((height * outSize) / width);
  const sized = img.getSize().width === outSize ? img : img.resize({ width: outSize, height: outH, quality: 'best' });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, sized.toPNG());
  win.destroy();
  fs.rmSync(tmp, { force: true });
  console.log(`  wrote ${path.relative(ROOT, out)} (${outSize}×${outH})`);
}

/** Each noise SVG, rasterised once and saved as WebP. */
async function bake() {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,<meta charset="utf-8">');
  const dir = path.join(ROOT, 'src', 'assets', 'textures');
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, markup, w, h] of TEXTURES) {
    const url = await win.webContents.executeJavaScript(`(async () => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(${JSON.stringify(markup)});
      await img.decode();
      const c = document.createElement('canvas');
      c.width = ${w};
      c.height = ${h};
      c.getContext('2d').drawImage(img, 0, 0, ${w}, ${h});
      return c.toDataURL('image/webp', 0.9);
    })()`);
    const data = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    fs.writeFileSync(path.join(dir, `${name}.webp`), data);
    console.log(`  wrote src/assets/textures/${name}.webp (${Math.round(data.length / 1024)} KB)`);
  }
  win.destroy();
}

app.disableHardwareAcceleration();
app.on('window-all-closed', () => {}); // keep running between renders
app.whenReady().then(async () => {
  try {
    await render(ICON(1024), 1024, 1024, path.join(ROOT, 'build', 'icon.png'));
    await render(ICON(256), 256, 256, path.join(ROOT, 'public', 'favicon.png'), 64);
    const icons = path.join(ROOT, 'public', 'icons');
    await render(ICON(1024), 1024, 1024, path.join(icons, 'icon-192.png'), 192);
    await render(ICON(1024), 1024, 1024, path.join(icons, 'icon-512.png'), 512);
    await render(ICON(1024, true), 1024, 1024, path.join(icons, 'icon-maskable-512.png'), 512);
    await render(ICON(1024, true), 1024, 1024, path.join(icons, 'apple-touch-icon.png'), 180);
    await render(OG, 1200, 630, path.join(ROOT, 'public', 'og.png'));
    await bake();
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
  app.quit();
});
