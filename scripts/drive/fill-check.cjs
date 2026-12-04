// Layout check: how full each page is, and whether anything overflows. Pages are measured from
// the reader's own leaves (all eight are mounted).
module.exports = async (t) => {
  await t.wait(9000);
  await require('./open-paper.cjs')(t);
  await t.wait(5000);
  const report = await t.js(`[...document.querySelectorAll('.reader .leaf .page')].map((page) => {
    const i = Number(page.dataset.page);
    const scale = page.getBoundingClientRect().width / 1100;
    const flows = [...page.querySelectorAll('.flow, .front__lower')];
    const f = page.querySelector('.flow:not(.flow--lead)');
    let used = null;
    if (f) {
      const fr = f.getBoundingClientRect();
      const cols = {};
      for (const e of f.querySelectorAll('p, .upd, .src, h3')) for (const r of e.getClientRects()) cols[Math.round(r.left / 40)] = Math.max(cols[Math.round(r.left / 40)] || 0, r.bottom);
      const bottom = Math.max(0, ...Object.values(cols));
      used = Math.round(((bottom - fr.top) / fr.height) * 100);
    }
    return { page: i + 1, usedPct: used, flowH: f ? Math.round(f.getBoundingClientRect().height / scale) : null, overflow: flows.some((x) => x.dataset.overflow || x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1) };
  })`);
  for (const r of report) t.log(JSON.stringify(r));
  t.log(JSON.stringify({ quick: await t.js(module.exports.spill) }));
  const name = process.env.DT_SHOT || 'fill';
  for (let i = 2; i <= 8; i++) {
    t.key('Right');
    await t.wait(2200);
    if (i === 2 || i === 4 || i === 8) await t.shot(`${name}-p${i}`);
  }
};
// (extra) what spills out of the Quick Hits box, if anything
module.exports.spill = `(() => { const f = document.querySelector('.reader .page[data-page="7"] .flow'); const b = f.getBoundingClientRect(); return { sw: f.scrollWidth, cw: f.clientWidth, sh: f.scrollHeight, ch: f.clientHeight, out: [...f.querySelectorAll('*')].filter((e) => [...e.getClientRects()].some((r) => r.right > b.right + 1 || r.bottom > b.bottom + 1)).slice(0, 3).map((e) => e.className + ' ' + e.textContent.slice(0, 40)) }; })()`;
