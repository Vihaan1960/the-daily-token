module.exports = async (t) => {
  await t.wait(9000); t.key('Return');
  for (let i = 0; i < 8; i++) { await t.wait(1500); t.log(`t+${(i + 1) * 1.5}s`, JSON.stringify(await t.js('window.__rasterMs || []'))); }
  await t.js(`window.__long = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'long-animation-frame' }); 1`);
};
