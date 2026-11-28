// Side-by-side magnified crop of two saved shots: DT_CROP="a,b,x,y,w,h,scale,out"
const fs = require('node:fs'); const path = require('node:path');
module.exports = async (t) => {
  const { nativeImage } = require('electron');
  const [a, b, x, y, w, h, sc, out] = process.env.DT_CROP.split(',');
  const dir = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
  const r = { x: +x, y: +y, width: +w, height: +h };
  const A = nativeImage.createFromPath(path.join(dir, a + '.png')).crop(r).resize({ width: +w * +sc, quality: 'good' });
  const B = nativeImage.createFromPath(path.join(dir, b + '.png')).crop(r).resize({ width: +w * +sc, quality: 'good' });
  const url = await t.js(`(async () => { const L = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = s; }); const [p, q] = await Promise.all([L(${JSON.stringify(A.toDataURL())}), L(${JSON.stringify(B.toDataURL())})]); const c = document.createElement('canvas'); c.width = p.width; c.height = p.height * 2 + 8; const g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, c.width, c.height); g.drawImage(p, 0, 0); g.drawImage(q, 0, p.height + 8); return c.toDataURL(); })()`);
  fs.writeFileSync(path.join(dir, out + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  t.log('crop', out);
};
