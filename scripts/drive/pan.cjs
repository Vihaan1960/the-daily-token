// Zoomed reading: the pointer alone moves nothing; wheel, shift-wheel, drag and arrows pan, within
// the page; a click after a drag opens nothing; Esc steps back.
module.exports = async (t) => {
  await t.wait(9000);
  await require('./open-paper.cjs')(t);
  await t.wait(2500);
  const at = () => t.js(`(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.rig')).transform); return [Math.round(m.e), Math.round(m.f), +m.a.toFixed(3)]; })()`);
  const s = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.4 }; })()`);
  const rest = await at();
  t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 });
  await t.wait(1500);
  const z = await at();
  t.log('rest', JSON.stringify(rest), 'zoomed', JSON.stringify(z));
  t.mouse('mouseMove', s.x - 300, s.y + 250);
  t.mouse('mouseMove', s.x + 200, s.y - 150);
  await t.wait(700);
  t.log('after mouse move (must equal zoomed)', JSON.stringify(await at()));
  const wheel = (dy, extra = {}) => t.win.webContents.sendInputEvent({ type: 'mouseWheel', x: Math.round(s.x), y: Math.round(s.y), deltaX: 0, deltaY: dy, canScroll: true, ...extra });
  wheel(-240); await t.wait(800);
  t.log('after wheel down', JSON.stringify(await at()));
  for (let i = 0; i < 20; i++) wheel(-400);
  await t.wait(1200);
  t.log('bottom clamp', JSON.stringify(await at()), 'window', JSON.stringify(await t.js('[innerWidth, innerHeight]')), 'paper', JSON.stringify(await t.js(`(() => { const b = document.querySelector('.rig').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; })()`)));
  await t.shot('pan-bottom');
  t.key('Up'); await t.wait(700);
  t.log('after Up key', JSON.stringify(await at()));
  t.mouse('mouseDown', s.x, s.y);
  for (let i = 1; i <= 8; i++) { t.mouse('mouseMove', s.x, s.y + i * 25, { button: 'left', modifiers: ['leftButtonDown'] }); await t.wait(30); }
  t.mouse('mouseUp', s.x, s.y + 200);
  await t.wait(600);
  t.log('after drag down 200', JSON.stringify(await at()), 'card open:', await t.js(`!!document.querySelector('.rcard')`));
  t.log('hint', await t.js(`document.querySelector('.hud__hint').textContent`));
  t.key('Escape'); await t.wait(1500);
  t.log('after Esc (must equal rest)', JSON.stringify(await at()));
};
