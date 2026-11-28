// The reading hint: shown as soon as the paper opens (zoom + view a section), kept through page
// turns, swapped for the pan hint while zoomed, and gone once the reader has zoomed this session.
module.exports = async (t) => {
  const hint = () => t.js(`(() => { const h = document.querySelector('.hud__hint'); return h.classList.contains('is-on') ? h.textContent.trim() : '(none)'; })()`);
  await t.wait(9000);
  await require('./open-paper.cjs')(t);
  await t.wait(2500);
  t.log('open     ', await hint());
  await t.shot('hint-open');
  t.key('Right');
  await t.wait(2400);
  t.log('page 2   ', await hint());
  await t.shot('hint-page2');
  const s = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.5 }; })()`);
  t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 });
  await t.wait(1500);
  t.log('zoomed   ', await t.js(`!!document.querySelector('.reader--crisp')`), await hint());
  t.key('Escape');
  await t.wait(1500);
  t.log('unzoomed ', await t.js(`!!document.querySelector('.reader--crisp')`), await hint());
};
