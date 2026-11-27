// Section 7 acceptance: folded state, hints beside the paper, the reading card, zoom, lighting.
module.exports = async (t) => {
  await t.wait(3000);
  await t.js(`localStorage.removeItem('dt:state:v1'); setTimeout(() => location.reload(), 30); 1`).catch(() => {});
  await t.wait(11000);
  t.win.focus();
  t.win.webContents.focus();
  const overlap = (sel) => t.js(`(() => { const h = document.querySelector('${sel}'); const p = document.querySelector('.rig'); if (!h || !p) return 'missing'; const a = h.getBoundingClientRect(), b = p.getBoundingClientRect(); const on = getComputedStyle(h.parentElement).opacity; return { visible: on, overlapsPaper: !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom), hint: [Math.round(a.left), Math.round(a.right)], paper: [Math.round(b.left), Math.round(b.right)] }; })()`);
  await t.shot('s7-folded');
  t.log('folded hint', JSON.stringify(await overlap('.hud__hint .chip')));
  t.log('layers', JSON.stringify(await t.js(`({ veil: getComputedStyle(document.querySelector('.veil')).zIndex, stage: getComputedStyle(document.querySelector('.stage')).zIndex })`)));
  // half open: one wheel burst then hold
  for (let i = 0; i < 4; i++) { await t.js(`window.dispatchEvent(new WheelEvent('wheel', { deltaY: 90, cancelable: true })); 1`); await t.wait(30); }
  await t.wait(120);
  await t.shot('s7-opening');
  t.key('Return');
  await t.wait(2600);
  await t.shot('s7-open');
  t.log('open hint', JSON.stringify(await overlap('.hud__hint .chip')));
  // reading card: click a story in the middle of the page
  const st = await t.js(`(() => { for (const el of document.querySelectorAll('.reader .leaf:not(.leaf--far) [data-story]')) { const b = el.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + Math.min(40, b.height / 2); const hit = document.elementFromPoint(x, y); if (b.width > 20 && hit && el.contains(hit) && !hit.closest('a') && !hit.closest('.reader__zone')) return { x, y, id: el.dataset.story }; } return null; })()`);
  t.log('story target', JSON.stringify(st));
  t.mouse('mouseMove', st.x, st.y); await t.wait(80); t.mouse('mouseDown', st.x, st.y); t.mouse('mouseUp', st.x, st.y);
  await t.wait(700);
  t.log('card', JSON.stringify(await t.js(`({ open: !!document.querySelector('.rcard'), headline: document.querySelector('.rcard__hl')?.textContent, focus: document.activeElement?.className })`)));
  await t.shot('s7-card');
  t.key('Escape'); await t.wait(400);
  t.log('after Esc', JSON.stringify(await t.js(`({ open: !!document.querySelector('.rcard') })`)));
  // double-click: zooms, no card
  t.mouse('mouseDown', st.x, st.y); t.mouse('mouseUp', st.x, st.y); t.mouse('mouseDown', st.x, st.y, { clickCount: 2 }); t.mouse('mouseUp', st.x, st.y, { clickCount: 2 });
  await t.wait(800);
  t.log('dblclick', JSON.stringify(await t.js(`({ card: !!document.querySelector('.rcard'), zoomed: !!document.querySelector('.reader--crisp') })`)));
  t.key('Escape'); await t.wait(800);
  // evening: force the darkest light and confirm the page is not dimmed (veil under the stage)
};
