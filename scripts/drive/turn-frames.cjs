// Section 2: an exact frame sequence of one turn in the real reader (posed, not timed), the
// stack after turning, a back turn's frames, and frame timing of real animated turns.
module.exports = async (t) => {
  await t.wait(9000);
  await t.js(`window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message)); window.addEventListener('unhandledrejection', (e) => window.__errs.push(String(e.reason))); 1`);
  t.key('Return');
  await t.wait(5000);
  const pose = (P, back) => t.js(`document.querySelector('.reader').__pose(${P}, ${!!back})`);
  for (const P of [0.08, 0.2, 0.33, 0.45, 0.58, 0.7, 0.8, 0.88, 0.95]) {
    const gl = await pose(P);
    await t.wait(60);
    await t.shot(`f-${String(Math.round(P * 100)).padStart(2, '0')}`);
    if (!gl) t.log('not GL at', P);
  }
  await pose(0);
  await t.wait(100);
  // real turns: timing
  await t.js(`window.__f = []; (() => { let l = performance.now(); const f = (n) => { window.__f.push(n - l); l = n; if (window.__f.length < 600) requestAnimationFrame(f); }; requestAnimationFrame(f); })(); 1`);
  for (let i = 0; i < 3; i++) { t.key('Right'); await t.wait(1000); }
  t.log('frames during 3 key turns', await t.js(`(() => { const f = window.__f.slice(2).sort((a,b)=>a-b); return 'p50 ' + f[f.length>>1].toFixed(1) + ' p95 ' + f[Math.floor(f.length*.95)].toFixed(1) + ' max ' + f[f.length-1].toFixed(1); })()`));
  await t.shot('f-stack');
  for (const P of [0.97, 0.9, 0.7, 0.45]) { await pose(P, true); await t.wait(60); await t.shot(`f-back-${Math.round(P * 100)}`); }
  await pose(1, true);
  // a real drag
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  const x0 = r.x + r.w * 0.8, y0 = r.y + r.h * 0.75;
  t.mouse('mouseMove', x0, y0); await t.wait(100); t.mouse('mouseDown', x0, y0);
  let x = x0;
  for (let i = 0; i < 20; i++) { x -= 16; t.mouse('mouseMove', x, y0, { modifiers: ['leftbuttondown'] }); await t.wait(20); }
  await t.shot('f-drag-held');
  t.log('drag held', JSON.stringify(await t.js(`({ curl: document.querySelector('.reader__curl').style.visibility, page: document.querySelector('.pager__num').textContent })`)));
  t.mouse('mouseUp', x, y0); await t.wait(1200);
  t.log('after drag', await t.js(`document.querySelector('.pager__num').textContent`), 'errors', JSON.stringify(await t.js('window.__errs')));
};
