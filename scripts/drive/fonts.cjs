// Section 3: the title font everywhere it appears (intro, masthead, HUD mark, page folio).
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  await t.wait(1700);
  await t.shot('font-intro');
  await t.wait(7500);
  t.key('Return');
  await t.wait(3000);
  await t.shot('font-desk');
  t.log('font check', JSON.stringify(await t.js(`({ loaded: document.fonts.check('400 27px "Manufacturing Consent"'), mark: getComputedStyle(document.querySelector('.hud__mark')).fontFamily })`)));
  const crop = async (sel, name) => {
    const b = await t.js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.floor(r.left) - 4, y: Math.floor(r.top) - 4, width: Math.ceil(r.width) + 8, height: Math.ceil(r.height) + 8 }; })()`);
    const img = await t.win.webContents.capturePage(b);
    fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG());
    t.log('crop', name, JSON.stringify(b));
  };
  await crop('.hud__mark', 'font-hud-mark');
  t.key('Right'); await t.wait(1500);
  await crop('.reader .leaf:not(.leaf--far) .folio__name', 'font-folio');
};
