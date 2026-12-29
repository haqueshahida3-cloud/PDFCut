'use strict';
// PDFCut desktop shell (Electron main process).
//  - GUI: opens the window with the web build, served from the custom scheme app://pdfcut/
//    (file:// cannot fetch WebAssembly, locale JSON or workers, so a real origin is used).
//  - CLI: `pdfcut --help`, `pdfcut split a.pdf ...` run the bundled CLI and exit without a window.
//  - "Open with PDFCut", file-manager actions (--open-tool), single instance, tray icon,
//    and a save dialog for downloads.

const path = require('node:path');
const fs = require('node:fs');
const { promisify } = require('node:util');
const os = require('node:os');
const { fileURLToPath } = require('node:url');
const { app, BrowserWindow, Tray, Menu, ipcMain, session, protocol, nativeImage } = require('electron');

const DIST_DIR = path.join(__dirname, '..', 'dist');
const CLI_PATH = path.join(__dirname, '..', 'dist-electron', 'cli.cjs');
const ASSETS = path.join(__dirname, 'assets');
const APP_ORIGIN = 'app://pdfcut';
const readFile = promisify(fs.readFile);
const startedAt = Date.now();

const CLI_COMMANDS = new Set(['info', 'split', 'merge', 'compress', 'convert', 'protect', 'repair', 'ocr', 'integrate', 'help']);
const CLI_FLAGS = new Set(['--help', '-h', '--version', '-v']);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// Must run before the app is ready: lets the custom scheme behave like a normal web origin.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

function log(message) {
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, 'pdfcut.log'), `${new Date().toISOString()} ${message}\n`);
  } catch {
    // Logging must never crash the app.
  }
}

process.on('uncaughtException', (err) => log(`uncaught: ${err && err.stack ? err.stack : err}`));

const userArgs = process.argv.slice(app.isPackaged ? 1 : 2);
const isCli = userArgs.length > 0 && (CLI_COMMANDS.has(userArgs[0]) || userArgs.some((a) => CLI_FLAGS.has(a)));

// The entry point is at the end of this file, after every module-level `const` is initialized.

async function runCliMode(args) {
  let code = 1;
  try {
    const { runCli } = require(CLI_PATH);
    code = await runCli(args, { version: app.getVersion() });
  } catch (err) {
    process.stderr.write(`pdfcut: ${err && err.message ? err.message : err}\n`);
  }
  app.exit(code);
}

// ---------------------------------------------------------------- GUI

let mainWindow = null;
let tray = null;
let quitting = false;
let rendererReady = false;
const queued = [];
const allowedPaths = new Set();
const selfTestOutput = process.env.PDFCUT_SELFTEST || '';

function parseOpenArgs(args, cwd = process.cwd()) {
  let tool = null;
  const paths = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--open-tool') {
      tool = args[++i] || null;
      continue;
    }
    if (a.startsWith('--open-tool=')) {
      tool = a.slice('--open-tool='.length) || null;
      continue;
    }
    if (a.startsWith('-')) continue;
    let p = a;
    if (a.startsWith('file://')) {
      try {
        p = fileURLToPath(a);
      } catch {
        continue;
      }
    }
    const abs = path.resolve(cwd, p);
    if (/\.pdf$/i.test(abs)) paths.push(abs);
  }
  return { tool, paths };
}

function dispatch(req) {
  if (!req.tool && req.paths.length === 0) {
    showWindow();
    return;
  }
  for (const p of req.paths) allowedPaths.add(p);
  if (rendererReady && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('app:open-request', req);
  } else {
    queued.push(req);
  }
  showWindow();
}

function showWindow() {
  if (!app.isReady()) return;
  if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createWindow() {
  rendererReady = false;
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    show: false,
    frame: false, // the app draws its own title bar (drag area + window buttons)
    backgroundColor: '#f4f5f9',
    autoHideMenuBar: true,
    title: 'PDFCut',
    icon: path.join(ASSETS, process.platform === 'win32' && fs.existsSync(path.join(ASSETS, 'icon.ico')) ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('maximize', () => mainWindow && mainWindow.webContents.send('win:maximized', true));
  mainWindow.on('unmaximize', () => mainWindow && mainWindow.webContents.send('win:maximized', false));
  mainWindow.on('close', (event) => {
    // With a tray icon, closing the window keeps PDFCut running in the background.
    if (!quitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  mainWindow.webContents.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
    if (isMainFrame && !isSameDocument) rendererReady = false;
  });
  mainWindow.webContents.on('render-process-gone', () => {
    rendererReady = false;
  });
  mainWindow.webContents.on('did-fail-load', (_e, code, desc) => log(`load failed: ${code} ${desc}`));
  mainWindow.loadURL(`${APP_ORIGIN}/index.html${process.env.PDFCUT_SELFTEST ? '?pdfcut-selftest=1' : ''}`);
}

function createTray() {
  try {
    const trayAsset = process.platform === 'win32' && fs.existsSync(path.join(ASSETS, 'tray.ico')) ? 'tray.ico' : 'tray.png';
    const icon = nativeImage.createFromPath(path.join(ASSETS, trayAsset));
    if (icon.isEmpty()) return;
    tray = new Tray(icon);
    tray.setToolTip('PDFCut');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open PDFCut', click: () => showWindow() },
        { type: 'separator' },
        { label: 'Split PDF', click: () => dispatch({ tool: 'split', paths: [] }) },
        { label: 'Merge PDFs', click: () => dispatch({ tool: 'merge', paths: [] }) },
        { label: 'Compress PDF', click: () => dispatch({ tool: 'compress', paths: [] }) },
        { type: 'separator' },
        {
          label: 'Quit PDFCut',
          click: () => {
            quitting = true;
            app.quit();
          },
        },
      ]),
    );
    tray.on('click', () => showWindow());
  } catch (err) {
    log(`tray unavailable: ${err.message}`);
    tray = null;
  }
}

/** Serves files from dist/ for app://pdfcut/<path>. Anything outside dist/ is refused. */
async function serveApp(request) {
  let rel;
  try {
    rel = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(DIST_DIR, rel);
  if (!file.startsWith(DIST_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
  try {
    const body = await readFile(file);
    return new Response(body, {
      headers: {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-cache',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function registerIpc() {
  ipcMain.handle('app:launch', () => {
    rendererReady = true;
    return queued.splice(0);
  });
  ipcMain.handle('fs:read', async (_event, filePath) => {
    if (!allowedPaths.has(filePath)) throw new Error('This file was not opened with PDFCut.');
    return readFile(filePath);
  });
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    totalMemMB: Math.round(os.totalmem() / 1048576),
    cpus: os.cpus().length,
  }));
  ipcMain.handle('shell:integrate', () => require(CLI_PATH).integrateFileManagers(false));
  ipcMain.on('win:minimize', () => mainWindow && mainWindow.minimize());
  ipcMain.on('win:toggle-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('win:close', () => mainWindow && mainWindow.close());
  ipcMain.handle('win:is-maximized', () => Boolean(mainWindow && mainWindow.isMaximized()));
}

function installDownloads() {
  // Downloads ask where to save, instead of silently filling ~/Downloads.
  session.defaultSession.on('will-download', (_event, item) => {
    item.setSaveDialogOptions({
      defaultPath: path.join(app.getPath('downloads'), item.getFilename()),
    });
  });
}

function runSelfTest() {
  // PDFCUT_SELFTEST=/path/shot.png: load the app, save a screenshot, report, and exit.
  // Used to verify an installed package actually starts and renders.
  const wc = mainWindow.webContents;
  wc.on('console-message', (_event, ...args) => {
    const d = args[0] && typeof args[0] === 'object' ? args[0] : { level: args[0], message: args[1] };
    if (Number(d.level) >= 2) process.stdout.write(`CONSOLE ${d.message} ${d.sourceId || ''}:${d.lineNumber || ''}\n`);
  });
  wc.on('render-process-gone', (_event, details) => process.stdout.write(`RENDERER GONE ${JSON.stringify(details)}\n`));
  wc.once('did-finish-load', () => {
    setTimeout(async () => {
      const wantsTools = Boolean(process.env.PDFCUT_SELFTEST_TOOLS);
      const wantsPdf = Boolean(process.env.PDFCUT_SELFTEST_PDF);
      const guard = setTimeout(() => {
        process.stdout.write(`SELFTEST TIMEOUT loading=${wc.isLoading()} url=${wc.getURL()} crashed=${wc.isCrashed()}\n`);
        app.exit(4);
      }, wantsTools ? 60000 : 15000);
      try {
        const probe = () =>
          mainWindow.webContents.executeJavaScript(
            `(() => {
              const nav = performance.getEntriesByType('navigation')[0];
              const ready = performance.getEntriesByName('pdfcut:ready')[0];
              const paint = performance.getEntriesByType('paint').find((p) => p.name === 'first-contentful-paint');
              return {
                bridge: !!(window.pdfcut && window.pdfcut.isElectron),
                title: document.title,
                text: document.body.innerText.slice(0, 120),
                pixels: (() => {
                  const c = document.querySelector('canvas[aria-label^="Page"]');
                  const counts = { red: 0, black: 0, white: 0 };
                  if (!c?.width) return counts;
                  const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                  for (let i = 0; i < data.length; i += 64) {
                    const [r, g, b, a] = data.subarray(i, i + 4);
                    if (a < 245) continue;
                    if (r > 230 && g < 30 && b < 30) counts.red++;
                    if (r < 30 && g < 30 && b < 30) counts.black++;
                    if (r > 245 && g > 245 && b > 245) counts.white++;
                  }
                  return counts;
                })(),
                desktop: document.documentElement.dataset.desktop || null,
                loadMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
                readyMs: ready ? Math.round(ready.startTime) : null,
                fcpMs: paint ? Math.round(paint.startTime) : null,
              };
            })()`,
          );
        let info = await probe();
        // A cold Windows runner can take longer than the base wait to fetch and paint the first page.
        const colorPass = (sample) => Object.values(sample.pixels).every((count) => count >= 30);
        if (wantsPdf && !colorPass(info)) {
          const deadline = Date.now() + 15000;
          while (Date.now() < deadline && !colorPass(info)) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            info = await probe();
          }
        }
        let workerPing = null;
        if (process.env.PDFCUT_SELFTEST) {
          workerPing = await mainWindow.webContents.executeJavaScript(
            `window.__pdfcutSelftest ? window.__pdfcutSelftest.ping() : null`,
          );
        }
        let toolCheck = null;
        if (process.env.PDFCUT_SELFTEST_TOOLS) {
          // Click every sidebar entry and verify that each lazy route renders a heading. This catches a
          // missing chunk in the packaged app, which a dependency-only build check cannot see.
          toolCheck = await mainWindow.webContents.executeJavaScript(`(async () => {
            const navButtons = () => Array.from(document.querySelectorAll('aside[aria-label="Main navigation"] nav button'));
            const heading = () => {
              const h = document.querySelector('main h1');
              return h && h.textContent ? h.textContent.trim() : '';
            };
            const labels = navButtons().map((b) => (b.textContent || '').trim()).filter(Boolean);
            const headings = new Set();
            const first = heading();
            if (first) headings.add(first);
            for (const label of labels) {
              const before = heading();
              const button = navButtons().find((b) => (b.textContent || '').trim() === label);
              if (!button) continue;
              button.click();
              let after = '';
              for (let i = 0; i < 40; i++) {
                await new Promise((resolve) => setTimeout(resolve, 50));
                after = heading();
                if (after && after !== before) break;
              }
              if (after) headings.add(after);
            }
            return { clicked: labels.length, distinct: headings.size, headings: Array.from(headings) };
          })()`);
        }
        const image = await mainWindow.webContents.capturePage();
        fs.writeFileSync(selfTestOutput, image.toPNG());
        const toolsOk = !toolCheck || (toolCheck.clicked >= 15 && toolCheck.distinct >= Math.min(15, toolCheck.clicked - 2));
        const workerOk = !process.env.PDFCUT_SELFTEST || (typeof workerPing === 'number' && workerPing > 0);
        const ok = info.bridge && info.desktop === 'true' && info.text.length > 0 && (!wantsPdf || colorPass(info)) && !wc.isCrashed() && toolsOk && workerOk;
        const report = { ok, ...info, painted: info.pixels.red + info.pixels.black, workerPing, tools: toolCheck, processStartupMs: Date.now() - startedAt, checkedAt: new Date().toISOString() };
        fs.writeFileSync(`${selfTestOutput}.json`, `${JSON.stringify(report, null, 2)}\n`);
        process.stdout.write(`SELFTEST ${ok ? 'OK' : 'FAILED'} ${JSON.stringify(report)}\n`);
        app.exit(ok ? 0 : 2);
      } catch (err) {
        process.stdout.write(`SELFTEST FAILED ${err.message}\n`);
        app.exit(3);
      }
    }, 6000);
  });
}

function startGui(args) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }

  const initial = parseOpenArgs(args);
  if (initial.tool || initial.paths.length) {
    for (const p of initial.paths) allowedPaths.add(p);
    queued.push(initial);
  }

  app.on('second-instance', (_event, argv, cwd) => {
    dispatch(parseOpenArgs(argv.slice(app.isPackaged ? 1 : 2), cwd));
  });
  app.on('before-quit', () => {
    quitting = true;
  });
  app.on('window-all-closed', () => {
    if (!tray) app.quit();
  });
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event, url) => {
      if (!url.startsWith(`${APP_ORIGIN}/`)) event.preventDefault();
    });
  });

  app.whenReady().then(() => {
    app.setName('PDFCut');
    if (process.platform === 'win32' && !process.windowsStore) {
      app.setAppUserModelId('NAHER.PDFCut');
    }
    try {
      app.setDesktopName('pdfcut.desktop');
    } catch {
      // Not supported on every Linux desktop; harmless.
    }
    // The app never needs camera, microphone, notifications or geolocation: refuse every request.
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    session.defaultSession.setPermissionCheckHandler(() => false);
    protocol.handle('app', serveApp);
    registerIpc();
    installDownloads();
    createWindow();
    createTray();
    if (selfTestOutput) runSelfTest();
    log(`window ready after ${Date.now() - startedAt} ms (v${app.getVersion()})`);
  });
}

// ---------------------------------------------------------------- entry point

if (isCli) {
  void runCliMode(userArgs);
} else {
  startGui(userArgs);
}
