// Section 4: source names on any page never open the browser; every source is reachable
// through a reading card; zoomed single clicks open cards; the narrow layout opens cards too.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(5000);
  t.log('anchors on pages (desk):', await t.js(`document.querySelectorAll('.reader a, .fold a').length`));
  const cardLinks = () => t.js(`[...document.querySelectorAll('.rcard a')].map((a) => a.textContent.trim())`);
  const closeCard = async () => { t.key('Escape'); await t.wait(350); };
  const clickAt = async (p) => { t.mouse('mouseMove', p.x, p.y); await t.wait(60); t.mouse('mouseDown', p.x, p.y); t.mouse('mouseUp', p.x, p.y); await t.wait(520); };
  let pressed = 0, carded = 0, turned = 0, missing = [];
  for (let k = 0; k < 8; k++) {
    for (let tries = 0; tries < 4; tries++) {
      const at = await t.js(`parseInt(document.querySelector('.pager__num')?.textContent || '0', 10)`);
      if (at === k + 1) break;
      t.key('Right'); await t.wait(2200);
    }
    await t.wait(300);
    const names = await t.js(`(() => { const out = []; const els = [...document.querySelectorAll('.reader .leaf:not(.leaf--far) .srcname')].filter((e) => { const b = e.getBoundingClientRect(); const h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.width > 3 && h && (h === e || e.contains(h) || h.contains(e)); }); const pick = [els[0], els[Math.floor(els.length / 2)], els[els.length - 1]].filter(Boolean); for (const e of new Set(pick)) { const b = e.getBoundingClientRect(); out.push({ name: e.textContent.trim(), x: b.left + b.width / 2, y: b.top + b.height / 2 }); } return out; })()`);
    for (const n of names) {
      const before = await t.js(`document.querySelector('.pager__num').textContent`);
      await clickAt(n);
      pressed++;
      const open = await t.js(`!!document.querySelector('.rcard')`);
      if (open) {
        carded++;
        const links = await cardLinks();
        if (!links.includes(n.name)) missing.push(`${k + 1}:${n.name}`);
        await closeCard();
      } else if ((await t.js(`document.querySelector('.pager__num').textContent`)) !== before) turned++;
      else missing.push(`${k + 1}:${n.name} (nothing happened)`);
    }
  }
  t.log(`source names pressed: ${pressed}; opened a card listing that source: ${carded}; turned the page (edge): ${turned}; problems: ${JSON.stringify(missing)}`);
  // credits on page 8 and a graphic caption
  for (const sel of ['.credits', '.gfx__cap']) {
    const p = await t.js(`(() => { const e = document.querySelector('.reader .leaf:not(.leaf--far) ${sel}'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width * 0.4, y: b.top + Math.min(b.height / 2, 30) }; })()`);
    if (!p) { t.log(sel, 'not on this page'); continue; }
    await clickAt(p);
    t.log(sel, 'card links:', JSON.stringify(await cardLinks()));
    await closeCard();
  }
  // zoom: double-click zooms; a single click then opens a card; double-click leaves zoom
  const s = await t.js(`(() => { const e = document.querySelector('.reader .leaf:not(.leaf--far) [data-story^="quick:u"]') || document.querySelector('.reader .leaf:not(.leaf--far) [data-story]'); const b = e.getBoundingClientRect(); return { x: b.left + 20, y: b.top + 6 }; })()`);
  t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 });
  await t.wait(900);
  const zoomed = await t.js(`!!document.querySelector('.reader--crisp')`);
  const z = await t.js(`(() => { const e = [...document.querySelectorAll('.reader .leaf:not(.leaf--far) [data-story]')].find((x) => { const b = x.getBoundingClientRect(); if (!(b.top > 80 && b.bottom < innerHeight - 80 && b.left > 40 && b.right < innerWidth - 40)) return false; const h = document.elementFromPoint(b.left + Math.min(40, b.width / 2), b.top + Math.min(20, b.height / 2)); return !!h && h.closest('[data-story]') === x; }); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + Math.min(40, b.width / 2), y: b.top + Math.min(20, b.height / 2), id: e.dataset.story }; })()`);
  if (z) await clickAt(z);
  t.log(`zoomed: ${zoomed}; single click while zoomed opened a card: ${await t.js(`!!document.querySelector('.rcard')`)} (${z && z.id})`);
  await t.shot('f4-zoom-card');
  await closeCard();
  if (z) { t.mouse('mouseDown', z.x, z.y); t.mouse('mouseUp', z.x, z.y); t.mouse('mouseDown', z.x, z.y, { clickCount: 2 }); t.mouse('mouseUp', z.x, z.y, { clickCount: 2 }); await t.wait(900); }
  t.log('after double-click: zoomed', await t.js(`!!document.querySelector('.reader--crisp')`), 'card', await t.js(`!!document.querySelector('.rcard')`));
  // narrow layout
  t.win.setMinimumSize(400, 400); t.win.setSize(760, 900); await t.wait(3000);
  const st = await t.js(`(() => { const e = document.querySelector('.phone .leaf:not(.leaf--far) [data-story]'); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + 20, y: b.top + 10, id: e.dataset.story }; })()`);
  if (st) { await clickAt(st); }
  t.log(`narrow layout: ${await t.js(`!!document.querySelector('.phone')`)}; tap opened a card: ${await t.js(`!!document.querySelector('.rcard')`)} (${st && st.id}); links in card: ${JSON.stringify(await cardLinks())}`);
  await t.shot('f4-narrow-card');
  t.win.setSize(1440, 900);
};
