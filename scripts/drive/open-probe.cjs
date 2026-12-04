// Diagnostic: frame gaps from the start of the intro's pull-back until the paper has landed.
module.exports = async (t) => {
  await t.js(`window.__f = []; window.__m = {}; (() => { let last = performance.now(); const tick = (n) => { window.__f.push([n, n - last]); last = n; const i = document.querySelector('.intro'); if (i && !window.__m.out && Number(getComputedStyle(i).opacity) < 0.995) window.__m.out = n; if (!i && !window.__m.gone) window.__m.gone = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); })(); 1`);
  await t.wait(11000);
  const r = await t.js(`(() => { const part = (a, b) => { const f = window.__f.filter((x) => x[0] > a && x[0] <= b).map((x) => x[1]); const s = [...f].sort((p, q) => p - q); return { frames: f.length, fps: Math.round(1000 * f.length / (b - a)), p95: Math.round(s[Math.floor(s.length * 0.95)] || 0), worst: Math.round(s[s.length - 1] || 0) }; }; const m = window.__m; return { out: Math.round(m.out), gone: Math.round(m.gone), pullback: part(m.out, m.gone), landing: part(m.gone, m.gone + 1500), after: part(m.gone + 1500, m.gone + 4500) }; })()`);
  t.log(JSON.stringify(r));
};
