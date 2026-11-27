// Section 2 in the real reader: frames of a dragged turn, a click turn, a back turn, the stack.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(4500); // unfold, then let the idle bitmaps finish
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  const state = () => t.js(`({ page: document.querySelector('.pager__num')?.textContent.replace(/\s/g,''), curl: document.querySelector('.reader__curl')?.style.visibility, stack: document.querySelector('.reader__stack')?.style.width })`);
  // a slow drag held at several points, from the lower right corner
  const x0 = r.x + r.w * 0.92, y0 = r.y + r.h * 0.8;
  t.mouse('mouseMove', x0, y0); await t.wait(100); t.mouse('mouseDown', x0, y0);
  const frames = [[0.15, 'a'], [0.35, 'b'], [0.6, 'c'], [0.9, 'd'], [1.2, 'e']];
  let x = x0;
  for (const [f, name] of frames) {
    const target = x0 - f * r.w;
    while (x > target) { x -= 14; t.mouse('mouseMove', x, y0 - (x0 - x) * 0.12, { modifiers: ['leftbuttondown'] }); await t.wait(16); }
    await t.wait(120);
    await t.shot(`g-drag-${name}`);
  }
  t.mouse('mouseUp', x, y0); await t.wait(900);
  t.log('after drag', JSON.stringify(await state()));
  await t.shot('g-after-drag');
  // a click turn: sample frames during the animation
  t.key('Right');
  for (let i = 0; i < 5; i++) { await t.wait(110); await t.shot(`g-key-${i}`); }
  await t.wait(800);
  t.log('after key', JSON.stringify(await state()));
  // back turn
  t.key('Left');
  for (let i = 0; i < 4; i++) { await t.wait(130); await t.shot(`g-back-${i}`); }
  await t.wait(800);
  t.log('after back', JSON.stringify(await state()));
  // frame timing over three quick turns
  await t.js(`window.__f = []; (() => { let l = performance.now(); const f = (n) => { window.__f.push(n - l); l = n; if (window.__f.length < 400) requestAnimationFrame(f); }; requestAnimationFrame(f); })(); 1`);
  for (let i = 0; i < 3; i++) { t.key('Right'); await t.wait(900); }
  t.log('frames', await t.js(`(() => { const f = window.__f.slice(2).sort((a,b)=>a-b); return 'p50 ' + f[f.length>>1].toFixed(1) + ' p95 ' + f[Math.floor(f.length*.95)].toFixed(1) + ' max ' + f[f.length-1].toFixed(1); })()`));
  t.log('end', JSON.stringify(await state()));
  await t.shot('g-stack');
};
