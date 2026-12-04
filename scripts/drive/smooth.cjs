// Smoothness across every transition: long animation frames (>50ms) and frame gaps (rAF), from
// launch through unfold, turns, zoom, pan, filing and the drawer. Real input, built app.
module.exports = async (t) => {
  await t.js(`window.__f = []; window.__l = []; (() => { let last = performance.now(); const tick = (n) => { window.__f.push([n, n - last]); last = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); new PerformanceObserver((x) => { for (const e of x.getEntries()) window.__l.push([e.startTime, e.duration]); }).observe({ type: 'long-animation-frame', buffered: true }); })(); 1`);
  const report = async (label, from) => {
    const r = await t.js(`(() => { const f = window.__f.filter((x) => x[0] > ${from}).map((x) => x[1]).sort((a, b) => a - b); const l = window.__l.filter((x) => x[0] + x[1] > ${from}); return { frames: f.length, p95: Math.round(f[Math.floor(f.length * 0.95)] || 0), worst: Math.round(f[f.length - 1] || 0), over33: f.filter((v) => v > 33).length, long: l.map((x) => Math.round(x[0] - ${from}) + ':' + Math.round(x[1])).join(' ') }; })()`);
    t.log(label.padEnd(9), JSON.stringify(r));
  };
  const now = () => t.js('performance.now()');
  const phase = async (label, act, ms) => {
    const from = await now();
    await act();
    await t.wait(ms);
    await report(label, from);
  };
  await t.wait(7000);
  await report('startup', 0);
  await t.wait(2500);
  await phase('unfold', () => t.key('Return'), 2200);
  await t.wait(5000); // let the page bitmaps be made
  await phase('turn1', () => t.key('Right'), 2100);
  await phase('turn2', () => t.key('Right'), 2100);
  await phase('turnback', () => t.key('Left'), 2100);
  const s = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.4 }; })()`);
  await phase('zoom-in', () => { t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 }); }, 1200);
  await phase('pan', async () => { for (let i = 0; i < 12; i++) { t.win.webContents.sendInputEvent({ type: 'mouseWheel', x: Math.round(s.x), y: Math.round(s.y), deltaX: 0, deltaY: i < 6 ? -100 : 100, canScroll: true }); await t.wait(90); } }, 700);
  await phase('zoom-out', () => t.key('Escape'), 1200);
  await phase('file', () => t.js(`document.querySelector('.hud__br .btn--accent').click()`), 3500);
  await phase('drawer', () => t.js(`document.querySelector('.dfront__pull').click()`), 1600);
};
