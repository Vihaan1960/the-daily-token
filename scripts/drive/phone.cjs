// The phone web app, as a phone would run it: dist/ served over http into a window with no desktop
// bridge, a 390x844 touch screen emulated, real touch events. Then the server stops and the page is
// reloaded, which only the offline copy can answer.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const DIST = path.join(__dirname, '..', '..', 'dist');
const SHOTS = path.join(__dirname, '..', '..', 'Claude outputs', 'shots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };

module.exports = async (t) => {
  const { BrowserWindow } = require('electron');
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(DIST, p);
    if (!file.startsWith(DIST) || !fs.existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://localhost:${server.address().port}/`;

  t.win.hide(); // a covered window stops drawing
  const win = new BrowserWindow({ width: 500, height: 700, webPreferences: { partition: `phone-${Date.now()}`, backgroundThrottling: false } });
  win.focus();
  const wc = win.webContents;
  const errors = [];
  wc.on('console-message', (e) => e.level === 'error' && errors.push(e.message));
  const dbg = wc.debugger;
  dbg.attach('1.3');
  const cdp = (m, p) => dbg.sendCommand(m, p);
  const screen = async (w, h) => {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true, screenWidth: w, screenHeight: h });
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  };
  await win.loadURL('about:blank');
  await screen(390, 844);
  await win.loadURL(url);
  const js = (c) => wc.executeJavaScript(c);
  const wait = t.wait;
  const shot = async (name) => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  };
  const touch = (type, pts) => cdp('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const tap = async (x, y) => {
    await touch('touchStart', [[x, y]]);
    await touch('touchEnd', []);
  };
  const swipe = async (x0, y0, x1, y1, steps = 10) => {
    await touch('touchStart', [[x0, y0]]);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', [[x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps]]);
      await wait(16);
    }
    await touch('touchEnd', []);
  };
  const state = () => js(`(() => { const r = document.querySelector('.phone__stage > .rig'); const m = r && new DOMMatrix(r.style.transform); return { page: document.querySelector('.phone__page b')?.textContent, zoom: !!document.querySelector('.phone--zoom'), at: m && [Math.round(m.e), Math.round(m.f), +m.a.toFixed(3)], card: !!document.querySelector('.rcard'), overflowX: document.documentElement.scrollWidth - innerWidth }; })()`);
  const log = async (label) => t.log(label.padEnd(22), JSON.stringify(await state()));

  await wait(8000);
  t.log('phone view', await js(`!!document.querySelector('.phone') + ' inner ' + innerWidth + 'x' + innerHeight + ' coarse ' + matchMedia('(pointer: coarse)').matches`));
  await log('opened');
  await shot('phone-1-open');
  await swipe(340, 420, 60, 430);
  await wait(2200);
  await log('after swipe left');
  await swipe(60, 420, 340, 430);
  await wait(2200);
  await log('after swipe right');
  await swipe(340, 420, 60, 430);
  await wait(2200);
  await tap(110, 330);
  await wait(90);
  await tap(112, 332);
  await wait(900);
  await log('after double tap');
  await shot('phone-2-zoom');
  await swipe(200, 600, 200, 300);
  await wait(1200);
  await log('after drag up');
  await tap(200, 400);
  await wait(90);
  await tap(200, 400);
  await wait(900);
  await log('after double tap back');
  // pinch out
  await touch('touchStart', [[170, 400]]);
  await touch('touchStart', [[170, 400], [230, 400]]);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', [[170 - i * 12, 400], [230 + i * 12, 400]]);
    await wait(16);
  }
  await touch('touchEnd', []);
  await wait(700);
  await log('after pinch out');
  await shot('phone-3-pinch');
  await tap(200, 400);
  await wait(90);
  await tap(200, 400);
  await wait(900);
  await log('double tap, whole page');
  const story = await js(`(() => { for (const e of document.querySelectorAll('.leaf:not(.leaf--far) [data-story*=":"]')) { const b = e.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + Math.min(14, b.height / 2); if (x < 60 || x > innerWidth - 60) continue; if (document.elementFromPoint(x, y)?.closest('[data-story]') === e) return [x, y]; } return null; })()`);
  if (story) await tap(...story);
  await wait(900);
  await log('after tapping a story');
  await shot('phone-4-card');
  await js(`document.querySelector('.rcard__close')?.click()`);
  await js(`[...document.querySelectorAll('.phone__top .btn')].at(-1).click()`);
  await wait(500);
  t.log('editions listed', await js(`document.querySelectorAll('.phone__list li').length`));
  await shot('phone-5-editions');
  await js(`document.querySelectorAll('.phone__list li button')[1]?.click()`);
  await wait(1800);
  t.log('picked second edition', await js(`document.querySelector('.phone__date').textContent`));

  await screen(844, 390);
  await wait(1500);
  await log('sideways');
  await shot('phone-6-sideways');
  await screen(390, 844);

  const sw = await js(`navigator.serviceWorker.ready.then(async () => ({ controlled: !!navigator.serviceWorker.controller, caches: await caches.keys(), manifest: await fetch('manifest.webmanifest').then((r) => r.json()).then((m) => m.name + ', ' + m.icons.length + ' icons') }))`);
  t.log('installable', JSON.stringify(sw));
  server.closeAllConnections();
  server.close();
  wc.reload();
  await wait(7000);
  t.log('offline reload', await js(`JSON.stringify({ phone: !!document.querySelector('.phone'), page: !!document.querySelector('.phone .page'), date: document.querySelector('.phone__date')?.textContent })`));
  await shot('phone-7-offline');
  t.log('console errors', errors.length, errors.slice(0, 5).join(' | ').slice(0, 600));
  win.destroy();
};
