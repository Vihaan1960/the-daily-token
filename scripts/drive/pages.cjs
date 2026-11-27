// Captures all eight pages flat (#/proof/N) and builds a contact sheet. DT_ZOOM optional.
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  const prefix = process.env.DT_PREFIX || 'page';
  for (let n = 1; n <= 8; n++) {
    t.js(`location.hash = '/proof/${n - 1}'; setTimeout(() => location.reload(), 30); 1`).catch(() => {});
    await t.wait(n === 1 ? 4000 : 2500);
    const over = await t.js(`[...document.querySelectorAll('.flow, .front__lower, .banner__hl')].map((el) => ({ c: el.className.split(' ')[0], fit: el.style.getPropertyValue('--fit'), over: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 }))`);
    t.log(`page ${n}`, JSON.stringify(over));
    await t.shot(`${prefix}-${n}`);
  }
  const files = [...Array(8).keys()].map((i) => 'data:image/png;base64,' + fs.readFileSync(path.join(dir, `${prefix}-${i + 1}.png`)).toString('base64'));
  const url = await t.js(`(async () => {
    const imgs = await Promise.all(${JSON.stringify(files)}.map((s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; })));
    const sheet = document.querySelector('.proof__sheet').getBoundingClientRect();
    const k = imgs[0].width / innerWidth, w = sheet.width * k, h = sheet.height * k, x0 = sheet.left * k, y0 = sheet.top * k;
    const c = document.createElement('canvas'); c.width = Math.round(w * 4); c.height = Math.round(h * 2); const g = c.getContext('2d');
    imgs.forEach((im, i) => g.drawImage(im, x0, y0, w, h, (i % 4) * w, Math.floor(i / 4) * h, w, h));
    return c.toDataURL('image/png');
  })()`);
  fs.writeFileSync(path.join(__dirname, '..', '..', 'Claude outputs', `${prefix}s.png`), Buffer.from(url.split(',')[1], 'base64'));
  t.log('sheet', `${prefix}s.png`);
};
