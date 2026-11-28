// Bitmap vs live page on all eight pages, in the real reader. For each page the live page is
// captured at rest, then its turning bitmap is drawn perfectly flat in the same place and
// captured again, and the two are compared by where their INK is: every firmly inked pixel in
// one (darker than INK) must have at least a faint mark (darker than MARK) within RADIUS pixels
// in the other, both ways. Anti-aliasing, hairlines that land a shade lighter, and slightly
// heavier strokes pass; a moved word, a different font or size, a new line break or a missing
// element leaves ink with nothing nearby and fails.
// DT_BREAK=1 rasterises without the embedded fonts (the old bug) to prove the check catches it.
const fs = require('node:fs');
const path = require('node:path');
const INK = 120; // firm ink (paper is ~225)
const MARK = 205; // any mark at all
const RADIUS = 2; // px
const LIMIT = Number(process.env.DT_LIMIT || 0.01); // fraction of ink pixels with no ink nearby

function inkMask(img) {
  const { width: w, height: h } = img.getSize();
  const bm = img.toBitmap(); // BGRA
  const m = new Uint8Array(w * h), mark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const l = 0.114 * bm[i * 4] + 0.587 * bm[i * 4 + 1] + 0.299 * bm[i * 4 + 2];
    m[i] = l < INK ? 1 : 0;
    mark[i] = l < MARK ? 1 : 0;
  }
  return { w, h, m, mark };
}
function dilate({ w, h, mark: m }) {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue;
    for (let dy = -RADIUS; dy <= RADIUS; dy++) for (let dx = -RADIUS; dx <= RADIUS; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) out[yy * w + xx] = 1;
    }
  }
  return out;
}
function compare(a, b) {
  const da = dilate(a), db = dilate(b);
  let inkA = 0, inkB = 0, lostA = 0, lostB = 0;
  const lost = new Uint8Array(a.w * a.h);
  for (let i = 0; i < a.m.length; i++) {
    if (a.m[i]) { inkA++; if (!db[i]) { lostA++; lost[i] = 1; } }
    if (b.m[i]) { inkB++; if (!da[i]) { lostB++; lost[i] = 1; } }
  }
  return { frac: Math.max(lostA / Math.max(inkA, 1), lostB / Math.max(inkB, 1)), lost, inkA, inkB };
}
module.exports = async (t) => {
  if (process.env.DT_BREAK) await t.js('window.__rasterNoFonts = true; 1');
  await t.wait(9000);
  await require('./open-paper.cjs')(t);
  await t.wait(9000); // let every bitmap finish while idle
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  let failed = 0;
  for (let k = 0; k < 8; k++) {
    for (let tries = 0; tries < 4; tries++) {
      const at = await t.js(`parseInt(document.querySelector('.pager__num')?.textContent || '0', 10)`);
      if (at === k + 1) break;
      t.key('Right');
      await t.wait(2400);
    }
    await t.wait(400);
    const b = await t.js(`(() => { const r = document.querySelector('.reader').getBoundingClientRect(); return { x: Math.round(r.left) + 2, y: Math.round(r.top) + 2, width: Math.round(r.width) - 4, height: Math.round(r.height) - 4 }; })()`);
    const live = await t.win.webContents.capturePage(b);
    const gl = await t.js(`document.querySelector('.reader').__pose(0, false, true)`);
    await t.wait(150);
    const bmp = await t.win.webContents.capturePage(b);
    await t.js(`document.querySelector('.reader').__pose(0)`);
    if (!gl) { t.log(`page ${k + 1}: no bitmap (not GL)`); failed++; continue; }
    const A = inkMask(live), Bm = inkMask(bmp);
    const c = compare(A, Bm);
    const frac = c.frac;
    if (process.env.DT_HEAT) {
      const { nativeImage } = require('electron');
      const out = Buffer.alloc(A.w * A.h * 4);
      for (let i = 0; i < A.w * A.h; i++) {
        const g = A.m[i] ? 90 : 225;
        out[i * 4] = c.lost[i] ? 0 : g; out[i * 4 + 1] = c.lost[i] ? 0 : g; out[i * 4 + 2] = c.lost[i] ? 255 : g; out[i * 4 + 3] = 255;
      }
      fs.writeFileSync(path.join(dir, `heat-p${k + 1}.png`), nativeImage.createFromBitmap(out, { width: A.w, height: A.h }).toPNG());
    }
    const ok = frac <= LIMIT;
    if (!ok) { failed++; fs.writeFileSync(path.join(dir, `raster-p${k + 1}-live.png`), live.toPNG()); fs.writeFileSync(path.join(dir, `raster-p${k + 1}-bitmap.png`), bmp.toPNG()); }
    const pager = await t.js(`document.querySelector('.pager__num')?.textContent.replace(/s/g, '')`);
    t.log(`page ${k + 1} [${pager}]: ${ok ? 'OK  ' : 'FAIL'} ${(frac * 100).toFixed(2)}% of ink has no ink within ${RADIUS}px in the other image (limit ${(LIMIT * 100).toFixed(1)}%)`);
  }
  t.log(failed ? `RESULT: ${failed} page(s) differ` : 'RESULT: all 8 pages match');
  if (failed) process.exitCode = 1;
};
