// Builds a contact sheet from saved shots: DT_CONTACT="out.png:shot1,shot2,..." (cropped to the paper area).
const fs = require('node:fs');
const path = require('node:path');
module.exports = async (t) => {
  const [out, list] = process.env.DT_CONTACT.split(':');
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  const files = list.split(',').map((n) => 'data:image/png;base64,' + fs.readFileSync(path.join(dir, n + '.png')).toString('base64'));
  const url = await t.js(`(async () => {
    const srcs = ${JSON.stringify(files)}, labels = ${JSON.stringify(list.split(','))};
    const imgs = await Promise.all(srcs.map((s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; })));
    const crop = ${process.env.DT_CROPBOX || "{ x: 0.04, y: 0, w: 0.72, h: 0.94 }"};
    const W0 = imgs[0].width, H0 = imgs[0].height, cw = Math.round(W0 * crop.w * 0.42), ch = Math.round(H0 * crop.h * 0.42), cols = Math.min(4, imgs.length), rows = Math.ceil(imgs.length / cols);
    const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const g = c.getContext('2d');
    imgs.forEach((im, i) => { const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; g.drawImage(im, W0 * crop.x, 0, W0 * crop.w, H0 * crop.h, x, y, cw, ch); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, 150, 30); g.fillStyle = '#f3ead6'; g.font = '16px sans-serif'; g.fillText(labels[i], x + 10, y + 21); });
    return c.toDataURL('image/png');
  })()`);
  fs.writeFileSync(path.join(__dirname, '..', '..', 'Claude outputs', out), Buffer.from(url.split(',')[1], 'base64'));
  t.log('contact sheet', out);
};
