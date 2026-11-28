// Fix 5 acceptance in the real reader: one continuous turn that rolls onto the bundle (rest B).
// Traces P every frame (timing, smoothness, no snap), films click/key/drag/back turns, catches a
// turn mid-way with a press that does not move, checks the coffee follows, and shoots the stack.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(5000); // unfold, then let the idle bitmaps finish
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  // per-frame trace of the reader's P, the coffee's liquid scale and the frame time
  await t.js(`(() => {
    const reader = document.querySelector('.reader');
    const liquid = [...document.querySelectorAll('.coffee [style]')].find((e) => /scale/.test(e.style.transform));
    window.__tr = []; let last = performance.now();
    const f = (now) => { const s = reader.__p(); window.__tr.push({ t: now, dt: now - last, leaf: s.leaf, p: s.p, index: s.index, gl: s.gl, cup: liquid ? parseFloat(liquid.style.transform.slice(6)) : null }); last = now; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    return 1;
  })()`);
  const mark = () => t.js(`window.__tr.length`);
  const summary = async (name, from) => {
    const s = await t.js(`(() => {
      const tr = window.__tr.slice(${from});
      const moving = tr.filter((x) => x.leaf >= 0);
      if (!moving.length) return { none: true, index: tr[tr.length - 1].index };
      const dur = moving[moving.length - 1].t - moving[0].t;
      let jump = 0; for (let i = 1; i < moving.length; i++) if (moving[i].leaf === moving[i - 1].leaf) jump = Math.max(jump, Math.abs(moving[i].p - moving[i - 1].p));
      const dts = moving.slice(1).map((x) => x.dt).sort((a, b) => a - b);
      const cups = tr.map((x) => x.cup).filter((c) => c != null);
      return { ms: Math.round(dur), frames: moving.length, maxStepP: +jump.toFixed(3), p50: +(dts[dts.length >> 1] || 0).toFixed(1), p95: +(dts[Math.floor(dts.length * 0.95)] || 0).toFixed(1), worst: +(dts[dts.length - 1] || 0).toFixed(1), cupFrom: cups[0], cupTo: cups[cups.length - 1], index: tr[tr.length - 1].index };
    })()`);
    t.log(name.padEnd(18), JSON.stringify(s));
  };

  // 1. arrow key: whole turn, frames along the way
  let m = await mark();
  t.key('Right');
  for (let i = 0; i < 6; i++) { await t.wait(220); await t.shot(`b-key-${i}`); }
  await t.wait(1200);
  await summary('1 key turn', m);

  // 2. click on the right edge
  m = await mark();
  t.mouse('mouseMove', r.x + r.w * 0.95, r.y + r.h * 0.5); await t.wait(80);
  t.mouse('mouseDown', r.x + r.w * 0.95, r.y + r.h * 0.5); t.mouse('mouseUp', r.x + r.w * 0.95, r.y + r.h * 0.5);
  await t.wait(2300);
  await summary('2 edge click', m);

  // 3. caught mid-turn: press and hold without moving, then let go
  m = await mark();
  t.key('Right');
  await t.wait(650);
  const cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.5;
  t.mouse('mouseMove', cx, cy); t.mouse('mouseDown', cx, cy);
  await t.shot('b-held-0');
  await t.wait(500);
  await t.shot('b-held-1');
  const held = await t.js(`(() => { const tr = window.__tr.slice(-20); return { pFirst: +tr[0].p.toFixed(3), pLast: +tr[tr.length - 1].p.toFixed(3), leaf: tr[tr.length - 1].leaf }; })()`);
  t.log('3 held             ', JSON.stringify(held));
  t.mouse('mouseUp', cx, cy);
  await t.wait(2000);
  await summary('3 caught+released', m);

  // 4. caught mid-turn and dragged back the way it came
  m = await mark();
  t.key('Right');
  await t.wait(700);
  t.mouse('mouseMove', cx, cy); t.mouse('mouseDown', cx, cy);
  for (let i = 1; i <= 16; i++) { t.mouse('mouseMove', cx + i * 14, cy, { modifiers: ['leftbuttondown'] }); await t.wait(20); }
  t.mouse('mouseUp', cx + 16 * 14, cy);
  await t.wait(2000);
  await summary('4 caught+reversed', m);

  // 5. slow drag from the lower corner, held at points, released past half: finishes on its own
  m = await mark();
  const x0 = r.x + r.w * 0.93, y0 = r.y + r.h * 0.82;
  t.mouse('mouseMove', x0, y0); await t.wait(100); t.mouse('mouseDown', x0, y0);
  let x = x0;
  for (const [f, name] of [[0.2, 'a'], [0.5, 'b'], [0.85, 'c']]) {
    const target = x0 - f * r.w;
    while (x > target) { x -= 12; t.mouse('mouseMove', x, y0 - (x0 - x) * 0.1, { modifiers: ['leftbuttondown'] }); await t.wait(16); }
    await t.wait(150);
    await t.shot(`b-drag-${name}`);
  }
  t.mouse('mouseUp', x, y0);
  for (let i = 0; i < 3; i++) { await t.wait(200); await t.shot(`b-release-${i}`); }
  await t.wait(1500);
  await summary('5 drag+release', m);

  // 6. back turn: the exact reverse
  m = await mark();
  t.key('Left');
  for (let i = 0; i < 6; i++) { await t.wait(220); await t.shot(`b-back-${i}`); }
  await t.wait(1200);
  await summary('6 back key', m);

  // 7. the bundle at rest after 1, 4 and 7 turned pages
  const goTo = async (n) => {
    for (let guard = 0; guard < 10; guard++) {
      const i = await t.js(`document.querySelector('.reader').__p().index`);
      if (i === n) return;
      t.key(i < n ? 'Right' : 'Left');
      await t.wait(1900);
    }
  };
  for (const n of [1, 4, 7]) { await goTo(n); await t.wait(400); await t.shot(`b-stack-${n}`); }
  t.log('stack sheets at 7:', await t.js(`document.querySelectorAll('.reader .estack i').length`));
};
