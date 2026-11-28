// With prefers-reduced-motion: a turn is immediate, never draws the WebGL sheet, and still moves the coffee.
module.exports = async (t) => {
  const dbg = t.win.webContents.debugger;
  dbg.attach('1.3');
  await dbg.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await t.js(`location.reload(); 1`);
  await t.wait(9000);
  t.log('reduce matches:', await t.js(`matchMedia('(prefers-reduced-motion: reduce)').matches`));
  t.key('Return');
  await t.wait(4000);
  t.log('state', await t.js(`JSON.stringify({ reader: !!document.querySelector('.reader'), pose: typeof document.querySelector('.reader')?.__p, hidden: document.querySelector('.reader')?.className })`));
  await t.js(`(() => { const r = document.querySelector('.reader'); window.__tr = []; const f = () => { window.__tr.push(r.__p()); if (window.__tr.length < 90) requestAnimationFrame(f); }; requestAnimationFrame(f); return 1; })()`);
  t.key('Right');
  await t.wait(1600);
  const s = await t.js(`(() => { const tr = window.__tr; if (!tr.length) return { empty: true }; return { framesMoving: tr.filter((x) => x.leaf >= 0).length, glEver: tr.some((x) => x.gl), index: tr[tr.length - 1].index }; })()`);
  t.log('reduced-motion turn', JSON.stringify(s));
  await t.shot('rm-after');
};
