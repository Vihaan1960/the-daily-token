// Reproduces "page changes on edge hover": page 1 at rest, then with the pointer on the right
// edge zone; also prints how Chromium serialises the suspect rules.
module.exports = async (t) => {
  await t.wait(9000);
  t.key('Return');
  await t.wait(7000);
  const r = await t.js(`(() => { const b = document.querySelector('.reader').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })()`);
  t.mouse('mouseMove', r.x - 60, r.y + r.h / 2); await t.wait(600);
  await t.shot(`${process.env.DT_TAG || 'before'}-hover-off`);
  t.mouse('mouseMove', r.x + r.w * 0.95, r.y + r.h * 0.5); await t.wait(900);
  await t.shot(`${process.env.DT_TAG || 'before'}-hover-on`);
  t.log('curl visible on hover:', await t.js(`document.querySelector('.reader__curl').style.visibility`));
  t.log('cssText:', JSON.stringify(await t.js(`(() => { const out = []; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; } for (const r of rs) if (r.selectorText && /\.sixty li i$|\.gfx__cap b$|\.credits__list i$/.test(r.selectorText)) out.push(r.cssText.slice(0, 160)); } return out; })()`)));
};
