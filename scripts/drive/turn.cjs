// Drives a real drag-to-turn in the desktop app: native mouse events, screenshots, state probes.
module.exports = async (t) => {
  await t.wait(9000);
  await t.js(`window.__ev = { dragstart: 0, selectstart: 0, cancel: 0, lost: 0 };
    ['dragstart','selectstart'].forEach(n => document.addEventListener(n, () => window.__ev[n]++, true));
    document.addEventListener('pointercancel', () => window.__ev.cancel++, true);
    document.addEventListener('lostpointercapture', () => window.__ev.lost++, true); 1`);
  t.key('Return');
  await t.wait(2500);
  await t.shot('1-unfolded');
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  t.log('reader', JSON.stringify(r));
  const probe = () => t.js(`({ pager: document.querySelector('.pager__num')?.textContent, clip: [...document.querySelectorAll('.leaf__clip')].map(c => c.style.transform).slice(0, 2), sel: String(getSelection()).slice(0, 40), ev: window.__ev, cursor: document.querySelector('.cursor')?.getAttribute('data-kind') })`);
  for (const [label, sx, dir] of [['fwd-text', 0.55, -1], ['fwd-link', null, -1], ['back', 0.3, 1]]) {
    let x = r.x + r.w * (sx ?? 0.5);
    let y = r.y + r.h * 0.55;
    if (sx == null) {
      const a = await t.js(`(() => { const as = [...document.querySelectorAll('.reader .leaf:not(.leaf--far) a')].map(a => a.getBoundingClientRect()).filter(b => b.width > 0 && b.left > ${r.x + r.w * 0.3}); const b = as[0]; return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null; })()`);
      if (!a) { t.log('no link found'); continue; }
      x = a.x; y = a.y;
    }
    t.mouse('mouseMove', x, y);
    await t.wait(150);
    t.mouse('mouseDown', x, y);
    for (let i = 1; i <= 14; i++) {
      t.mouse('mouseMove', x + dir * i * 22, y + i, { modifiers: ['leftbuttondown'] });
      await t.wait(30);
      if (i === 8) { await t.shot(`2-${label}-mid`); t.log(label, 'mid', JSON.stringify(await probe())); }
    }
    t.mouse('mouseUp', x + dir * 14 * 22, y + 14);
    await t.wait(1200);
    t.log(label, 'after', JSON.stringify(await probe()));
    await t.shot(`3-${label}-after`);
  }
};
