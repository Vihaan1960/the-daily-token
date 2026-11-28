// Sections 5-6 prototype: frame sequences of one turn for rest A and rest B, and the edge stack
// with 1, 4 and 7 pages turned. Saves shots and builds contact sheets.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  t.js(`location.hash = '/proof/turn'; setTimeout(() => location.reload(), 50); 1`).catch(() => {});
  await t.wait(1500);
  let status = '';
  for (let i = 0; i < 40 && !/rasterised|Failed/.test(status); i++) { await t.wait(500); status = await t.js(`document.querySelector('.turnproof__status')?.textContent || ''`); }
  t.log('status', status);
  t.log('perf A', await t.js(`window.__perf2('A')`), 'perf B', await t.js(`window.__perf2('B')`));
  const ts = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1];
  for (const rest of ['A', 'B']) {
    for (const v of ts) {
      await t.js(`window.__turn2(${v}, '${rest}', 3)`);
      await t.wait(160);
      await t.shot(`p5-${rest}-${String(Math.round(v * 100)).padStart(3, '0')}`);
    }
    for (const n of [1, 4, 7]) {
      await t.js(`window.__turn2(${rest === 'A' ? 1 : 1}, '${rest}', ${n})`);
      await t.wait(160);
      await t.shot(`p6-${rest}-stack${n}`);
    }
  }
};
