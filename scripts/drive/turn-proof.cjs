// Section 2 prototype: open #/proof/turn, capture live frames and a contact sheet of one turn.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  t.js(`location.hash = '/proof/turn/0.35'; setTimeout(() => location.reload(), 50); 1`).catch(() => {});
  await t.wait(1500);
  let status = '';
  for (let i = 0; i < 40 && !/rasterised|Failed/.test(status); i++) { await t.wait(500); status = await t.js(`document.querySelector('.turnproof__status')?.textContent || ''`); }
  t.log('status', status);
  if (/Failed/.test(status)) return;
  for (const v of [0.15, 0.35, 0.5, 0.7, 0.9]) { await t.js(`window.__turn(${v})`); await t.wait(150); await t.shot(`turn-${String(v).replace('.', '')}`); }
  t.log('perf', await t.js('window.__perf()'));
  const url = await t.js('window.__strip(8)');
  fs.writeFileSync(path.join(__dirname, '..', '..', 'Claude outputs', 'shots', 'turn-strip.png'), Buffer.from(url.split(',')[1], 'base64'));
  t.log('strip saved');
};
