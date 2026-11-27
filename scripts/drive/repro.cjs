// Tries the suspected triggers of the drag freeze: a drag that starts on a link, and a drag
// across text that a double-click has selected. Records frame times while dragging.
module.exports = async (t) => {
  await t.wait(9000);
  await t.js(`window.__ev = { dragstart: 0, selectstart: 0, cancel: 0, lost: 0 };
    ['dragstart','selectstart'].forEach(n => document.addEventListener(n, () => window.__ev[n]++, true));
    document.addEventListener('pointercancel', () => window.__ev.cancel++, true);
    document.addEventListener('lostpointercapture', () => window.__ev.lost++, true);
    window.__frames = []; let last = performance.now();
    (function f(now) { window.__frames.push(now - last); last = now; if (window.__frames.length > 4000) window.__frames.shift(); requestAnimationFrame(f); })(last); 1`);
  t.key('Return');
  await t.wait(2500);
  const probe = () => t.js(`({ pager: document.querySelector('.pager__num')?.textContent, clip0: document.querySelectorAll('.leaf__clip')[0]?.style.transform, sel: String(getSelection()).slice(0, 40), ev: window.__ev, zoomed: document.querySelector('.reader--crisp') != null })`);
  const frames = () => t.js(`(() => { const f = window.__frames.splice(0); f.sort((a,b)=>a-b); return { n: f.length, p50: f[f.length>>1]?.toFixed(1), p95: f[Math.floor(f.length*0.95)]?.toFixed(1), max: f[f.length-1]?.toFixed(1) }; })()`);
  const drag = async (label, x, y, dx) => {
    await t.js('window.__frames = []; 1');
    t.mouse('mouseDown', x, y);
    for (let i = 1; i <= 14; i++) { t.mouse('mouseMove', x + dx * i, y + i, { modifiers: ['leftbuttondown'] }); await t.wait(30); if (i === 8) await t.shot(`r-${label}-mid`); }
    t.log(label, 'mid-frames', JSON.stringify(await frames()), JSON.stringify(await probe()));
    t.mouse('mouseUp', x + dx * 14, y + 14);
    await t.wait(1200);
    t.log(label, 'after', JSON.stringify(await probe()));
  };
  // 1) a link in the middle of the page
  const a = await t.js(`(() => { for (const el of document.querySelectorAll('.reader .leaf a')) { const b = el.getBoundingClientRect(); const cx = b.left + b.width/2, cy = b.top + b.height/2; const hit = document.elementFromPoint(cx, cy); if (b.width && hit && hit.closest('a') === el) return { x: cx, y: cy, text: el.textContent }; } return null; })()`);
  t.log('link', JSON.stringify(a));
  if (a) await drag('link', a.x, a.y, -22);
  // 2) double-click a word (zooms + may select), Esc, then drag across the same spot
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  const x = r.x + r.w * 0.45, y = r.y + r.h * 0.6;
  t.mouse('mouseDown', x, y); t.mouse('mouseUp', x, y);
  t.mouse('mouseDown', x, y, { clickCount: 2 }); t.mouse('mouseUp', x, y, { clickCount: 2 });
  await t.wait(800);
  t.log('after dblclick', JSON.stringify(await probe()));
  t.key('Escape');
  await t.wait(900);
  await drag('after-dblclick', x, y, -22);
  await t.shot('r-end');
};
