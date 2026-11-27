// A/B: long frames during turns with (A) as built, (B) covered pages kept painted (no occlusion
// culling), (C) no SVG ink filter. Each variant: two turns forward, two back.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(7000);
  const css = process.env.DT_AB ? JSON.parse(process.env.DT_AB) : { A: '', B: '.leaf { opacity: 0.999; }', C: '.page__ink { filter: none !important; }' };
  for (const [name, rule] of Object.entries(css)) {
    await t.js(`(() => { let s = document.getElementById('ab'); if (!s) { s = document.createElement('style'); s.id = 'ab'; document.head.appendChild(s); } s.textContent = ${JSON.stringify(rule)}; return 1; })()`);
    await t.wait(1500);
    const out = [];
    for (const key of ['Right', 'Right', 'Left', 'Left']) {
      await t.js(`window.__f = []; (() => { let l = performance.now(), n = 0; const f = (now) => { window.__f.push(now - l); l = now; if (++n < 110) requestAnimationFrame(f); }; requestAnimationFrame(f); })(); 1`);
      t.key(key);
      await t.wait(1300);
      out.push(await t.js(`(() => { const f = window.__f.slice(1); const over = f.filter((x) => x > 20); return Math.round(Math.max(...f)) + 'ms max, ' + over.length + ' slow'; })()`));
    }
    t.log(name, rule || '(as built)', '→', out.join(' | '));
  }
};
