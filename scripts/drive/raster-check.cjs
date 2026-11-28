// Bitmap vs live page on all eight pages, in the real reader. For each page the live page is
// captured at rest, then its turning bitmap is drawn perfectly flat in the same place and
// captured again. Both are reduced to luminance in 4x4-pixel blocks, which absorbs anti-aliasing,
// the resampling of fine hatching and the half-pixel snapping of lines; the bitmap may shift by
// one block to align. A block "differs" when its luminance moves by more than TOL. A changed
// font, size, line break or missing element moves whole words and lands far above LIMIT.
// DT_BREAK=1 rasterises without the embedded fonts (the old bug) to prove the check catches it.
const fs = require('node:fs');
const path = require('node:path');
const TOL = 24;
const LIMIT = Number(process.env.DT_LIMIT || 0.004); // fraction of blocks

function luma(img) {
  const { width: w, height: h } = img.getSize();
  const bm = img.toBitmap(); // BGRA
  const B = 4, W = Math.floor(w / B), H = Math.floor(h / B), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0;
    for (let dy = 0; dy < B; dy++) for (let dx = 0; dx < B; dx++) {
      const i = ((y * B + dy) * w + (x * B + dx)) * 4;
      sum += 0.114 * bm[i] + 0.587 * bm[i + 1] + 0.299 * bm[i + 2];
    }
    out[y * W + x] = sum / (B * B);
  }
  return { W, H, px: out };
}
function compare(a, b) {
  let best = { frac: 1, mean: 255 };
  for (let sy = -1; sy <= 1; sy++) for (let sx = -1; sx <= 1; sx++) {
    let diff = 0, n = 0, sum = 0;
    for (let y = 2; y < a.H - 2; y++) for (let x = 2; x < a.W - 2; x++) {
      const d = Math.abs(a.px[y * a.W + x] - b.px[(y + sy) * b.W + (x + sx)]);
      sum += d; n++;
      if (d > TOL) diff++;
    }
    if (diff / n < best.frac) best = { frac: diff / n, mean: sum / n, sx, sy };
  }
  return best;
}
module.exports = async (t) => {
  if (process.env.DT_BREAK) await t.js('window.__rasterNoFonts = true; 1');
  await t.wait(9000);
  t.key('Return');
  await t.wait(9000); // unfold, then let every bitmap finish while idle
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  let failed = 0;
  for (let k = 0; k < 8; k++) {
    if (k > 0) { t.key('Right'); await t.wait(2600); }
    const b = await t.js(`(() => { const r = document.querySelector('.reader').getBoundingClientRect(); return { x: Math.round(r.left) + 2, y: Math.round(r.top) + 2, width: Math.round(r.width) - 4, height: Math.round(r.height) - 4 }; })()`);
    const live = await t.win.webContents.capturePage(b);
    const gl = await t.js(`document.querySelector('.reader').__pose(0, false, true)`);
    await t.wait(150);
    const bmp = await t.win.webContents.capturePage(b);
    await t.js(`document.querySelector('.reader').__pose(0)`);
    if (!gl) { t.log(`page ${k + 1}: no bitmap (not GL)`); failed++; continue; }
    const la = luma(live), lb = luma(bmp);
    const c = compare(la, lb);
    if (process.env.DT_HEAT) {
      const { nativeImage } = require('electron');
      const out = Buffer.alloc(la.W * la.H * 4);
      for (let i = 0; i < la.W * la.H; i++) {
        const y = Math.floor(i / la.W), x = i % la.W, j = (y + (c.sy || 0)) * lb.W + x + (c.sx || 0);
        const d = Math.abs(la.px[i] - (lb.px[j] ?? la.px[i]));
        const g = la.px[i] * 0.5 + 100;
        out[i * 4] = d > TOL ? 0 : g; out[i * 4 + 1] = d > TOL ? 0 : g; out[i * 4 + 2] = d > TOL ? 255 : g; out[i * 4 + 3] = 255;
      }
      fs.writeFileSync(path.join(dir, `heat-p${k + 1}.png`), nativeImage.createFromBitmap(out, { width: la.W, height: la.H }).toPNG());
    }
    const frac = c.frac, sum = c.mean, n = 1;
    const ok = frac <= LIMIT;
    if (!ok) { failed++; fs.writeFileSync(path.join(dir, `raster-p${k + 1}-live.png`), live.toPNG()); fs.writeFileSync(path.join(dir, `raster-p${k + 1}-bitmap.png`), bmp.toPNG()); }
    const pager = await t.js(`document.querySelector('.pager__num')?.textContent.replace(/s/g, '')`);
    t.log(`page ${k + 1} [${pager}]: ${ok ? 'OK  ' : 'FAIL'} ${(frac * 100).toFixed(3)}% blocks differ (limit ${(LIMIT * 100).toFixed(2)}%), mean ${(sum / n).toFixed(2)}, shift ${c.sx},${c.sy}`);
  }
  t.log(failed ? `RESULT: ${failed} page(s) differ` : 'RESULT: all 8 pages match');
  if (failed) process.exitCode = 1;
};
