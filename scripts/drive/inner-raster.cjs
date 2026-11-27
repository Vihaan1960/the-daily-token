// Inner-page bitmap vs live page: pose page 2 at P=0.0006 (bitmap, flat) and at rest (DOM), compare.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(7000);
  t.key('Right');
  await t.wait(4000);
  const b = await t.js(`(() => { const r = document.querySelector('.reader').getBoundingClientRect(); return { x: Math.round(r.left + r.width * 0.1), y: Math.round(r.top + r.height * 0.3), width: Math.round(r.width * 0.8), height: Math.round(r.height * 0.4) }; })()`);
  const mean = (img) => { const bm = img.toBitmap(); let r = 0, g = 0, bl = 0, n = 0; for (let i = 0; i < bm.length; i += 4 * 53) { bl += bm[i]; g += bm[i + 1]; r += bm[i + 2]; n++; } return [r, g, bl].map((x) => Math.round(x / n)).join(','); };
  t.log('live page 2  ', mean(await t.win.webContents.capturePage(b)));
  const gl = await t.js(`document.querySelector('.reader').__pose(0.0006)`);
  await t.wait(150);
  t.log('bitmap page 2', mean(await t.win.webContents.capturePage(b)), 'gl:', gl);
  await t.shot('inner-bitmap');
  await t.js(`document.querySelector('.reader').__pose(0)`);
};
