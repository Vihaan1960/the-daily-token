// Section 1 acceptance: drags from text, a link and the edge zone, both directions; a plain
// link click still opens (intercepted here so nothing actually opens); the ring never sticks.
module.exports = async (t) => {
  await t.wait(9000);
  await t.js(`window.__opened = []; 1`);
  t.key('Return');
  await t.wait(3800);
  const st = () => t.js(`({ page: document.querySelector('.pager__num')?.textContent.replace(/\s/g,''), card: !!document.querySelector('.rcard'), down: document.querySelector('.cursor')?.classList.contains('is-down'), clips: [...document.querySelectorAll('.leaf__clip')].map(c => Math.round(parseFloat((c.style.transform.match(/-?[\d.]+/)||[0])[0]))) })`);
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  const link = () => t.js(`(() => { for (const el of document.querySelectorAll('.reader .leaf:not(.leaf--far) .srcname')) { const b = el.getBoundingClientRect(); const cx = b.left + b.width/2, cy = b.top + b.height/2; const hit = document.elementFromPoint(cx, cy); if (b.width && hit && (hit === el || el.contains(hit)) && cx > ${r.x + r.w * 0.15} && cx < ${r.x + r.w * 0.85}) return { x: cx, y: cy }; } return null; })()`);
  const drag = async (name, x, y, dx, shotAt = 7) => {
    t.mouse('mouseMove', x, y); await t.wait(120);
    t.mouse('mouseDown', x, y);
    for (let i = 1; i <= 12; i++) { t.mouse('mouseMove', x + dx * i, y, { modifiers: ['leftbuttondown'] }); await t.wait(28); if (i === shotAt) await t.shot(`d-${name}`); }
    t.mouse('mouseUp', x + dx * 12, y);
    await t.wait(1100);
    t.log(name.padEnd(16), JSON.stringify(await st()));
  };
  // plain click on a source name: opens its card (never the browser), must not turn
  let a = await link();
  t.mouse('mouseMove', a.x, a.y); await t.wait(100); t.mouse('mouseDown', a.x, a.y); t.mouse('mouseUp', a.x, a.y); await t.wait(500);
  t.log('source click    ', JSON.stringify(await st()), 'card:', await t.js(`document.querySelector('.rcard a')?.textContent || 'none'`));
  t.key('Escape'); await t.wait(400);
  await drag('1-from-text', r.x + r.w * 0.6, r.y + r.h * 0.5, -24);
  a = await link();
  await drag('2-from-link', a.x, a.y, -24);
  await drag('3-from-edge', r.x + r.w * 0.96, r.y + r.h * 0.4, -26);
  await drag('4-back', r.x + r.w * 0.3, r.y + r.h * 0.5, 24);
  await drag('5-back', r.x + r.w * 0.05, r.y + r.h * 0.7, 26);
  // released early: must fall back
  await drag('6-early-release', r.x + r.w * 0.7, r.y + r.h * 0.5, -6, 99);
};
