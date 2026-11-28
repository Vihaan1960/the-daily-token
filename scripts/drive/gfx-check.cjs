// Every graphic on every page (#/proof/N): timeline labels must not overlap each other, and no
// graphic's text may run outside its figure. Shoots each page that has a timeline.
module.exports = async (t) => {
  let bad = 0;
  for (let n = 0; n < 8; n++) {
    t.js(`location.hash = '/proof/${n}'; setTimeout(() => location.reload(), 30); 1`).catch(() => {});
    await t.wait(n === 0 ? 4000 : 2500);
    const r = await t.js(`(() => {
      const out = { kind: null, overlaps: [], outside: [] };
      const fig = document.querySelector('.proof__sheet .gfx') || document.querySelector('.gfx');
      if (!fig) return out;
      out.kind = [...fig.classList].find((c) => /^gfx--(?!on-)/.test(c));
      const box = fig.getBoundingClientRect();
      const labels = [...fig.querySelectorAll('.tl__pt')].map((e) => e.getBoundingClientRect());
      for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
        const a = labels[i], b = labels[j];
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.overlaps.push(i + '/' + j);
      }
      for (const e of fig.querySelectorAll('b, span, em, .co__fig, .co__label')) {
        const b = e.getBoundingClientRect();
        if (!b.width) continue;
        if (b.left < box.left - 0.5 || b.right > box.right + 0.5 || b.top < box.top - 0.5 || b.bottom > box.bottom + 0.5) out.outside.push((e.textContent || '').slice(0, 30));
      }
      return out;
    })()`);
    if (r.overlaps.length || r.outside.length) bad++;
    t.log(`page ${n + 1}`, JSON.stringify(r));
    if (r.kind === 'gfx--timeline') await t.shot(`tl-p${n + 1}`);
  }
  t.log(bad ? `RESULT: ${bad} page(s) with problems` : 'RESULT: all graphics clear');
};
