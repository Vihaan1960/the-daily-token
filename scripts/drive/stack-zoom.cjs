// Close-up of the edge stack (section 6) with 1, 4 and 7 pages turned, resting option B.
const fs = require('node:fs'); const path = require('node:path');
module.exports = async (t) => {
  t.js(`location.hash = '/proof/turn'; setTimeout(() => location.reload(), 50); 1`).catch(() => {});
  await t.wait(1500);
  for (let i = 0; i < 40; i++) { await t.wait(500); if (/rasterised/.test(await t.js(`document.querySelector('.turnproof__status')?.textContent || ''`))) break; }
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  for (const n of [1, 4, 7]) {
    await t.js(`window.__turn2(0, 'B', ${n})`); await t.wait(250);
    const r = await t.js(`(() => { const b = document.querySelector('.turnproof__stage').getBoundingClientRect(); return { x: Math.round(b.left - 40), y: Math.round(b.top + b.height * 0.05), width: 120, height: Math.round(b.height * 0.3) }; })()`);
    const img = await t.win.webContents.capturePage(r);
    fs.writeFileSync(path.join(dir, `stackclose${n}.png`), img.resize({ width: r.width * 3, quality: 'best' }).toPNG());
    const b = await t.js(`(() => { const b = document.querySelector('.turnproof__stage').getBoundingClientRect(); return { x: Math.round(b.left - 60), y: Math.round(b.bottom - 90), width: 140, height: 110 }; })()`);
    fs.writeFileSync(path.join(dir, `stackfoot${n}.png`), (await t.win.webContents.capturePage(b)).resize({ width: 420, quality: 'best' }).toPNG());
  }
  t.log('done');
};
