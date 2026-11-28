// Walks pages 1 -> 8 -> 1 with the arrow keys, one turn at a time, and logs the reader's state
// after each: catches a turn that is refused or a reader whose index and visible page disagree.
module.exports = async (t) => {
  const errs = [];
  t.win.webContents.on('console-message', (e, level, msg) => { if (level >= 2) errs.push(msg.slice(0, 200)); });
  await t.wait(9000);
  await require('./open-paper.cjs')(t);
  await t.wait(3000);
  const st = () => t.js(`(() => { const r = document.querySelector('.reader'); const s = r.__p(); const vis = [...r.querySelectorAll('.leaf')].map((l, k) => getComputedStyle(l).visibility === 'visible' ? k : -1).filter((k) => k >= 0); return { pager: document.querySelector('.pager__num')?.textContent.replace(/\\s/g, ''), index: s.index, leaf: s.leaf, p: +s.p.toFixed(3), gl: s.gl, visibleLeaves: vis.join(','), card: !!document.querySelector('.rcard'), zoom: !!document.querySelector('.reader--crisp'), stack: r.querySelectorAll('.estack i').length }; })()`);
  await t.shot('walk-start');
  t.log('start', JSON.stringify(await st()), await t.js(`document.querySelectorAll('.reader').length + ' readers'`));
  for (const [key, n] of [['Right', 7], ['Left', 7], ['Right', 7], ['Left', 7]]) {
    for (let i = 0; i < n; i++) {
      t.key(key);
      await t.wait(2000);
      t.log(key.padEnd(5), JSON.stringify(await st()));
    }
  }
  t.log('errors', JSON.stringify(errs));
};
