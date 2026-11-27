// Long-animation-frame attribution during real turns: script vs style/layout vs render.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(7000);
  await t.js(`window.__loaf = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__loaf.push(e); }).observe({ type: 'long-animation-frame', buffered: false }); 1`);
  for (let k = 0; k < 2; k++) {
    await t.js(`window.__loaf.length = 0; window.__t0 = performance.now(); 1`);
    t.key('Right');
    await t.wait(1600);
    t.log(`turn ${k + 1}`, JSON.stringify(await t.js(`window.__loaf.map((e) => ({ at: Math.round(e.startTime - window.__t0), dur: Math.round(e.duration), script: Math.round(e.scripts.reduce((a, s) => a + s.duration, 0)), styleLayout: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0, render: e.renderStart ? Math.round(e.startTime + e.duration - e.renderStart) : 0, top: e.scripts.sort((a,b)=>b.duration-a.duration).slice(0,2).map((s) => (s.invoker || '') + ' ' + Math.round(s.duration)) }))`), null, 0));
  }
};
