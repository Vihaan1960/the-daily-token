// Compares the rasterised page 1 with the live DOM page 1: mean colour of the same region.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  t.js(`location.hash = '/proof/turn/0'; setTimeout(() => location.reload(), 50); 1`).catch(() => {});
  await t.wait(1500);
  let status = '';
  for (let i = 0; i < 40 && !/rasterised|Failed/.test(status); i++) { await t.wait(500); status = await t.js(`document.querySelector('.turnproof__status')?.textContent || ''`); }
  t.log('status', status);
  const url = await t.js('window.__front()');
  fs.writeFileSync(path.join(__dirname, '..', '..', 'Claude outputs', 'shots', 'raster-front.png'), Buffer.from(url.split(',')[1], 'base64'));
  const b = await t.js(`(() => { const r = document.querySelector('.turnproof__src .page:first-child').getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }; })()`);
  const mean = (img) => { const bm = img.toBitmap(); let r = 0, g = 0, bl = 0, n = 0; for (let i = 0; i < bm.length; i += 4 * 101) { bl += bm[i]; g += bm[i + 1]; r += bm[i + 2]; n++; } return [r, g, bl].map((x) => Math.round(x / n)).join(','); };
  t.log('webgl sheet at rest :', mean(await t.win.webContents.capturePage(b)));
  await t.js(`document.querySelector('.turnproof canvas').style.visibility = 'hidden'; document.querySelector('.turnproof__src .page:first-child').style.visibility = 'visible'; 1`);
  await t.wait(300);
  t.log('live DOM page 1     :', mean(await t.win.webContents.capturePage(b)));
  await t.shot('live-front');
};
