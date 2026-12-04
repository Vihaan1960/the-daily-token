// Diagnostic: trace one action (DT_ACT = zoom | turn | file) and sum time by thread and event.
module.exports = async (t) => {
  await t.wait(8000);
  await require('./open-paper.cjs')(t);
  await t.wait(8000);
  const dbg = t.win.webContents.debugger;
  dbg.attach('1.3');
  const ev = [];
  let done;
  const complete = new Promise((r) => (done = r));
  dbg.on('message', (_, method, params) => {
    if (method === 'Tracing.dataCollected') for (const e of params.value) ev.push(e);
    if (method === 'Tracing.tracingComplete') done();
  });
  const s = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left + b.width * 0.5, y: b.top + b.height * 0.4 }; })()`);
  const act = process.env.DT_ACT || 'zoom';
  await dbg.sendCommand('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,toplevel,viz', transferMode: 'ReportEvents' });
  if (act === 'zoom') {
    t.mouse('mouseDown', s.x, s.y); t.mouse('mouseUp', s.x, s.y); t.mouse('mouseDown', s.x, s.y, { clickCount: 2 }); t.mouse('mouseUp', s.x, s.y, { clickCount: 2 });
    await t.wait(1000);
  } else if (act === 'turn') {
    t.key('Right');
    await t.wait(2200);
  } else {
    await t.js(`document.querySelector('.hud__br .btn--accent').click()`);
    await t.wait(2800);
  }
  await dbg.sendCommand('Tracing.end');
  await complete;
  const names = new Map(ev.filter((e) => e.name === 'thread_name').map((e) => [`${e.pid}:${e.tid}`, e.args.name]));
  const sums = new Map();
  const counts = new Map();
  for (const e of ev) {
    if (e.ph !== 'X' || !e.dur || /RunTask|ThreadController|ThreadPool|Scheduler::|MessagePump|Graphics.Pipeline/.test(e.name)) continue;
    const k = `${(names.get(`${e.pid}:${e.tid}`) || e.tid).replace(/\/\d+$|\d+$/, '')} | ${e.name}`;
    sums.set(k, (sums.get(k) || 0) + e.dur / 1000);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const t0 = ev.reduce((a, e) => (e.ts > 0 && e.ts < a ? e.ts : a), Infinity);
  const mains = ev.filter((e) => e.ph === 'X' && e.dur > 60000 && names.get(`${e.pid}:${e.tid}`) === 'CrRendererMain' && /RunTask/.test(e.name));
  for (const k of mains) {
    const kids = ev.filter((e) => e.ph === 'X' && e.pid === k.pid && e.tid === k.tid && e !== k && e.ts >= k.ts && e.ts + (e.dur || 0) <= k.ts + k.dur && !/RunTask/.test(e.name));
    const m = new Map();
    for (const e of kids) m.set(e.name, (m.get(e.name) || 0) + (e.dur || 0) / 1000);
    t.log('long task at', Math.round((k.ts - t0) / 1000), Math.round(k.dur / 1000), [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, v]) => `${n} ${Math.round(v)}`).join(', '));
  }
  [...sums].sort((a, b) => b[1] - a[1]).slice(0, 14).forEach(([k, v]) => t.log(Math.round(v), 'ms x', counts.get(k), k));
};
