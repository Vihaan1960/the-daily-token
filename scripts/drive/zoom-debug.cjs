module.exports = async (t) => {
  await t.wait(9000); t.key('Return'); await t.wait(5000);
  await t.js(`window.__ev = []; for (const n of ['pointerdown','pointerup','click','dblclick']) window.addEventListener(n, (e) => window.__ev.push(n + ':' + (e.target.className || e.target.tagName).toString().slice(0, 30)), true); 1`);
  const s = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.5 }; })()`);
  t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 });
  await t.wait(1200);
  t.log('zoomed', await t.js(`!!document.querySelector('.reader--crisp')`), 'card', await t.js(`!!document.querySelector('.rcard')`));
  await t.js(`window.__ev = []; 1`);
  const z = await t.js(`(() => { const e = [...document.querySelectorAll('.reader .leaf:not(.leaf--far) [data-story]')].find((x) => { const b = x.getBoundingClientRect(); return b.top > 80 && b.bottom < innerHeight - 80 && b.left > 40 && b.right < innerWidth - 40; }); const b = e.getBoundingClientRect(); const x = b.left + 20, y = b.top + 10; const h = document.elementFromPoint(x, y); return { x, y, id: e.dataset.story, hit: h && (h.className || h.tagName).toString().slice(0, 40), inStory: e.contains(h) }; })()`);
  t.log('target', JSON.stringify(z));
  t.mouse('mouseMove', z.x, z.y); await t.wait(80); t.mouse('mouseDown', z.x, z.y); t.mouse('mouseUp', z.x, z.y);
  await t.wait(600);
  t.log('events', JSON.stringify(await t.js('window.__ev')), 'card', await t.js(`!!document.querySelector('.rcard')`), 'zoomed', await t.js(`!!document.querySelector('.reader--crisp')`));
};
