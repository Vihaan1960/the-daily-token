// Where do turn frames go? (1) posing the sheet every frame with no page change, (2) real turns
// with long frames stamped relative to the turn's start.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(7000);
  t.log('sweep (draw only)', await t.js(`new Promise((res) => { const r = document.querySelector('.reader'); const f = []; let l = performance.now(), i = 0; const step = (n) => { f.push(n - l); l = n; r.__pose(Math.min(0.81, i / 60 * 0.81)); if (++i < 90) requestAnimationFrame(step); else { r.__pose(0); f.sort((a,b)=>a-b); res('p50 ' + f[f.length>>1].toFixed(1) + ' p95 ' + f[Math.floor(f.length*.95)].toFixed(1) + ' max ' + f[f.length-1].toFixed(1)); } }; requestAnimationFrame(step); })`));
  await t.wait(500);
  for (let k = 0; k < 2; k++) {
    await t.js(`window.__long = []; window.__t0 = performance.now(); (() => { let l = performance.now(), n = 0; const f = (now) => { if (now - l > 25) window.__long.push(Math.round(now - window.__t0) + ':' + Math.round(now - l)); l = now; if (++n < 120) requestAnimationFrame(f); }; requestAnimationFrame(f); })(); 1`);
    t.key('Right');
    await t.wait(1600);
    t.log(`turn ${k + 1} long frames (ms since key: duration)`, JSON.stringify(await t.js('window.__long')));
  }
};
