/**
 * The Daily Token — desktop shell.
 *
 * Wraps the built web app (dist/). Issues come from the deployed site (config.json
 * `issuesBaseUrl`, overridden by the ISSUES_BASE_URL env var) and the last 30 are kept on disk,
 * so the app opens offline. With no URL configured it reads the issues bundled in dist/.
 */
const { app, BrowserWindow, Menu, ipcMain, shell, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const KEEP = 30;
const TIMEOUT = 10_000;

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
  } catch {
    return {};
  }
}
const config = readConfig();

// Test runs (DT_DRIVE / DT_SMOKE) get their own data folder: they never touch the installed
// app's saved state, and they can run while the installed app is open.
if (process.env.DT_DRIVE || process.env.DT_SMOKE) app.setPath('userData', path.join(require('node:os').tmpdir(), 'daily-token-test'));
// In test runs, record attempts to open the system browser instead of opening it.
if (process.env.DT_DRIVE) shell.openExternal = async (url) => console.log('DRIVE external-open', url);
const withSlash = (u) => (u && !u.endsWith('/') ? `${u}/` : u || '');
const ISSUES_BASE = withSlash(process.env.ISSUES_BASE_URL || config.issuesBaseUrl || '');
const SITE_URL = withSlash(config.siteUrl || ISSUES_BASE);

/* ── window state ─────────────────────────────────────────────────────────── */

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadState() {
  const fallback = { width: 1440, height: 900, maximized: false };
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const area = screen.getDisplayMatching({ x: s.x ?? 0, y: s.y ?? 0, width: s.width, height: s.height }).workArea;
    const visible = s.x == null || (s.x < area.x + area.width - 80 && s.x + s.width > area.x + 80 && s.y >= area.y - 10 && s.y < area.y + area.height - 80);
    return visible ? { ...fallback, ...s } : { ...fallback, width: s.width, height: s.height };
  } catch {
    return fallback;
  }
}

function trackState(win) {
  let timer = null;
  const save = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const maximized = win.isMaximized();
      const b = maximized || win.isFullScreen() ? win.getNormalBounds() : win.getBounds();
      try {
        fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized }));
      } catch {
        /* best effort */
      }
    }, 300);
  };
  ['resize', 'move', 'maximize', 'unmaximize'].forEach((e) => win.on(e, save));
  win.on('close', save);
}

/* ── issues: network → disk cache → bundled ───────────────────────────────── */

const NAME = /^(index|\d{4}-\d{2}-\d{2})\.json$/;
const cacheDir = () => path.join(app.getPath('userData'), 'issues');

function prune() {
  const dir = cacheDir();
  const issues = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse();
  issues.slice(KEEP).forEach((f) => fs.rmSync(path.join(dir, f), { force: true }));
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function getJSON(name) {
  if (typeof name !== 'string' || !NAME.test(name)) throw new Error('bad issue name');
  const cached = path.join(cacheDir(), name);
  const bundled = path.join(DIST, 'issues', name);
  if (ISSUES_BASE) {
    try {
      const res = await fetch(new URL(`issues/${name}`, ISSUES_BASE), { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      fs.mkdirSync(cacheDir(), { recursive: true });
      fs.writeFileSync(cached, JSON.stringify(data));
      prune();
      return { data, offline: false };
    } catch {
      if (fs.existsSync(cached)) return { data: readJson(cached), offline: true };
      if (fs.existsSync(bundled)) return { data: readJson(bundled), offline: true };
      throw new Error(`${name} is not available offline`);
    }
  }
  return { data: readJson(bundled), offline: false };
}

ipcMain.handle('dt:getJSON', (_e, name) => getJSON(name));
ipcMain.on('dt:site', (e) => {
  e.returnValue = SITE_URL;
});

/* ── window ───────────────────────────────────────────────────────────────── */

let win = null;

function createWindow() {
  const s = loadState();
  win = new BrowserWindow({
    x: s.x,
    y: s.y,
    width: s.width,
    height: s.height,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'The Daily Token',
    backgroundColor: '#0b0806',
    autoHideMenuBar: true,
    icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (s.maximized) win.maximize();
  trackState(win);
  win.once('ready-to-show', () => win.show());

  // Story links open in the reader's own browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file://')) return;
    e.preventDefault();
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
  });

  void win.loadFile(path.join(DIST, 'index.html'));
  win.on('closed', () => (win = null));

  // `DT_DRIVE=scripts/drive/turn.cjs npm run electron`: run a test script that sends real
  // (native) mouse and key input to the window and saves screenshots, then exit.
  if (process.env.DT_DRIVE) {
    win.webContents.once('did-finish-load', async () => {
      const shots = path.join(ROOT, 'Claude outputs', 'shots');
      fs.mkdirSync(shots, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const wc = win.webContents;
      const t = {
        win,
        wait,
        js: (code) => wc.executeJavaScript(code),
        shot: async (name) => {
          const img = await wc.capturePage();
          fs.writeFileSync(path.join(shots, `${name}.png`), img.toPNG());
          console.log(`DRIVE shot ${name}.png`);
        },
        mouse: (type, x, y, extra = {}) => wc.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'left', clickCount: 1, ...extra }),
        key: (keyCode) => {
          wc.sendInputEvent({ type: 'keyDown', keyCode });
          wc.sendInputEvent({ type: 'keyUp', keyCode });
        },
        log: (...a) => console.log('DRIVE', ...a),
      };
      try {
        await require(path.resolve(ROOT, process.env.DT_DRIVE))(t);
        app.exit(0);
      } catch (err) {
        console.error('DRIVE failed', err);
        app.exit(1);
      }
    });
  }

  // `DT_SMOKE=1 npm run electron`: load, check the desk rendered with an edition, print, exit.
  if (process.env.DT_SMOKE) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(async () => {
        const report = await win.webContents
          .executeJavaScript(`({ bridge: !!window.dailyToken, desk: !!document.querySelector('.desk'), paper: !!document.querySelector('.rig .page'), editions: document.querySelectorAll('.folder').length + ' folders', title: document.title })`)
          .catch((e) => ({ error: String(e) }));
        console.log('SMOKE', JSON.stringify({ ...report, issuesBase: ISSUES_BASE || '(bundled)' }));
        app.exit(report.bridge && report.desk && report.paper ? 0 : 1);
      }, 9000);
    });
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    // No visible menu. macOS keeps a minimal one so Quit, Copy and Paste still work.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
