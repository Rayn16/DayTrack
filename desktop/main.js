// DayTrack for Windows: the same pages as the phone, with their files inside the exe. It is also the DayTrack server (server.js),
// so it starts with Windows and keeps running next to the clock when its window is closed.
const { app, BrowserWindow, Tray, Menu, Notification, net, protocol, session, shell, globalShortcut, screen } = require('electron');
const fs = require('fs'), path = require('path');
const { spawn } = require('child_process');
const server = require('./server');

const WEB = path.join(__dirname, 'web'), ICON = path.join(__dirname, 'icon.ico'), RELEASES = 'https://github.com/Rayn16/DayTrack/releases';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const HIDDEN = path.join(app.getPath('userData'), 'start-hidden'); // left by an update that should come back without a window
const build = Number(app.getVersion().split('.')[2]) || 0; // the version is 1.0.<GitHub build>, set when the release is built
let win, panel, tray, serving = false, quitting = false, updating = false, newest = 0;

if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// Made hidden when Windows starts, because its page rings the reminders on this computer
function open() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({ width: Math.min(1360, width), height: Math.min(860, height), minWidth: 380, show: false, title: 'DayTrack', icon: ICON, backgroundColor: '#0c0a0a', autoHideMenuBar: true, webPreferences: { backgroundThrottling: false } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } }); // the phone still needs the server
  win.loadURL('app://daytrack/');
}
function show() { if (!win) open(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }

// Ctrl+Alt+D: today over whatever is on the screen, gone again when you click next to it
function togglePanel() {
  if (panel && panel.isVisible()) return panel.hide();
  if (panel) { panel.webContents.executeJavaScript('dtPanelShow()').catch(() => {}); panel.show(); return panel.focus(); }
  const { x, y, width } = screen.getPrimaryDisplay().workArea;
  panel = new BrowserWindow({ width: 380, height: 540, x: x + width - 396, y: y + 16, frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, show: false, title: 'DayTrack today', icon: ICON, backgroundColor: '#0c0a0a' });
  panel.on('blur', () => panel.hide());
  panel.on('closed', () => { panel = null; });
  panel.once('ready-to-show', () => { panel.show(); panel.focus(); });
  panel.loadURL('app://daytrack/?panel=1');
}

// ── Updates ──
// The "desktop" release on GitHub says which build it is
async function checkUpdate() {
  try {
    const r = await net.fetch('https://api.github.com/repos/Rayn16/DayTrack/releases/tags/desktop');
    const n = Number(((await r.json()).body || '').match(/Build (\d+)/)?.[1]) || 0;
    if (n <= build || n === newest) return;
    newest = n; menu();
    const note = new Notification({ title: 'DayTrack update ready', body: 'Click to install it. DayTrack restarts by itself.' });
    note.on('click', () => update(false)); note.show();
  } catch (e) { console.warn('Update check:', e.message); }
}
// Electron's own downloader gets the installer, because it goes on by itself where a lost connection stopped it.
// The installer closes this app, installs over it and starts it again (--force-run).
function update(hidden) {
  if (updating) return;
  updating = true;
  const url = `${RELEASES}/download/desktop/DayTrack-Setup.exe`, setup = path.join(app.getPath('temp'), 'DayTrack-Setup.exe'), from = session.fromPartition('update');
  from.once('will-download', (_, item) => {
    let tries = 0;
    item.setSavePath(setup);
    item.on('updated', (_, state) => {
      if (win) win.setProgressBar(item.getPercentComplete() / 100); // on its button in the taskbar
      if (state !== 'interrupted') return;
      if (tries++ < 20) setTimeout(() => item.resume(), 3000); else item.cancel(); // no internet for a minute
    });
    item.once('done', (_, state) => {
      if (win) win.setProgressBar(-1);
      const failed = () => {
        updating = false;
        const note = new Notification({ title: 'The DayTrack update did not work', body: 'Click to get it in your browser.' });
        note.on('click', () => shell.openExternal(url)); note.show();
      };
      if (state !== 'completed') return failed();
      if (hidden) fs.writeFileSync(HIDDEN, ''); // asked for by the phone, maybe during a game: no window
      const run = spawn(setup, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' });
      run.once('error', failed);
      run.once('spawn', () => { run.unref(); quitting = true; app.quit(); });
    });
  });
  from.downloadURL(url);
}
function menu() {
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open DayTrack', click: show }, { label: 'Today (Ctrl+Alt+D)', click: togglePanel },
    ...(newest ? [{ label: `Update to ${newest}`, click: () => update(false) }] : []), { label: 'Quit', click: () => app.quit() }]));
}

// ── The page's files, and what it asks the app ──
const ASKS = {
  info: () => Response.json({ build }),
  update: () => { update(false); return new Response(); },
  show: () => { show(); return new Response(); },
  panel: () => { if (panel) panel.hide(); return new Response(); },
};
async function serve(req) {
  const { pathname, search } = new URL(req.url), ask = pathname.match(/^\/__dt\/(\w+)$/);
  if (ask) return Object.hasOwn(ASKS, ask[1]) ? ASKS[ask[1]]() : new Response(null, { status: 404 });
  if (/^\/(\.netlify\/functions|pc)\//.test(pathname)) { // sync, Gwen: the same server the phone uses
    if (!serving) return new Response('The DayTrack server is not running', { status: 503 });
    const body = req.method === 'GET' ? undefined : await req.arrayBuffer();
    return fetch(`http://127.0.0.1:${server.PORT}${pathname}${search}`, { method: req.method, headers: { 'Content-Type': 'application/json' }, body });
  }
  const file = path.join(WEB, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file)) return new Response('Not found', { status: 404 });
  return new Response(fs.readFileSync(file), { headers: { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' } });
}

app.on('second-instance', (_, args) => { if (!args.includes('--hidden')) show(); }); // an old second startup entry must not open the window
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {}); // stay next to the clock
app.whenReady().then(async () => {
  app.setAppUserModelId('com.rayn16.daytrack'); // Windows shows the alerts under this name
  protocol.handle('app', req => serve(req).catch(e => { console.error('Page:', e.message); return new Response(null, { status: 502 }); }));
  try {
    await server.start({ dataDir: path.join(app.getPath('userData'), 'data'), keysFile: path.join(app.getPath('documents'), 'Gwen', 'daytrack.json'), serverDir: path.join(__dirname, 'server'),
      hooks: { version: app.getVersion(), update: () => update(true) } });
    serving = true;
  } catch (e) { console.error('The DayTrack server did not start:', e.message); }

  tray = new Tray(ICON); tray.setToolTip('DayTrack'); tray.on('click', show); menu();
  if (!globalShortcut.register('Control+Alt+D', togglePanel)) console.warn('Another program uses Ctrl+Alt+D');
  if (app.isPackaged) {
    // The first start adds DayTrack to the apps that start with Windows. Turned off there, it stays off.
    if (!app.getLoginItemSettings().launchItems.length) app.setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] });
    setTimeout(checkUpdate, 3e4); setInterval(checkUpdate, 6 * 36e5);
  }
  // The note from an update only counts for five minutes, so a later start by hand always shows the window
  let hidden = process.argv.includes('--hidden');
  try { hidden = hidden || Date.now() - fs.statSync(HIDDEN).mtimeMs < 3e5; } catch (e) { /* no update */ }
  fs.rmSync(HIDDEN, { force: true });
  if (hidden) open(); else show();
});
