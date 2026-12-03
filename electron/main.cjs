'use strict';

const { app, BrowserWindow, ipcMain, clipboard, shell, Menu, powerMonitor } = require('electron');
const path = require('path');
const { VaultManager } = require('./vaults.cjs');

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const CLIPBOARD_CLEAR_MS = 30_000;

let win = null;
let manager = null;
let clipboardTimer = null;
let lastCopied = null;

// Only one instance may touch the vault file at a time.
// Use the same data folder in dev and in the installed app (productName would otherwise
// change it to "%APPDATA%\Password Manager" and the installed app wouldn't see your vaults).
app.setPath('userData', path.join(app.getPath('appData'), 'password-manager'));

const gotInstanceLock = app.requestSingleInstanceLock();
if (!gotInstanceLock) {
  app.quit();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 920,
    minHeight: 600,
    backgroundColor: '#0f1117',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    title: 'Password Manager',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.once('ready-to-show', () => win.show());

  if (DEV_URL) {
    win.loadURL(DEV_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Never open new windows inside the app; send http(s) links to the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (DEV_URL && url.startsWith(DEV_URL)) return;
    e.preventDefault();
  });

  win.on('closed', () => {
    win = null;
  });
}

function lockAndNotify() {
  if (manager && manager.anyUnlocked()) {
    manager.lockAll();
    clearClipboardIfOurs();
    if (win) win.webContents.send('vault:locked');
  }
}

function clearClipboardIfOurs() {
  if (lastCopied !== null && clipboard.readText() === lastCopied) clipboard.clear();
  lastCopied = null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Register an IPC handler that only accepts calls from our own window. */
function handle(channel, fn, { requireUnlocked = false } = {}) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!win || event.sender !== win.webContents) return { ok: false, error: 'Unauthorized' };
    try {
      if (requireUnlocked && !manager.hasActive()) throw new Error('Vault is locked');
      return { ok: true, data: await fn(...args) };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  });
}

function registerIpc() {
  // ----- vault management -----
  handle('vault:status', () => manager.status());

  handle('vaults:create', (opts) => manager.create(opts));

  handle('vaults:unlock', async (id, password) => {
    try {
      await manager.unlock(id, password);
    } catch (err) {
      await sleep(600); // slow down guessing
      throw err;
    }
  });

  handle('vaults:select', (id) => manager.select(id));
  handle('vaults:update', (id, changes) => manager.update(id, changes));

  handle('vaults:delete', async (id, password) => {
    try {
      await manager.remove(id, password);
    } catch (err) {
      await sleep(600);
      throw err;
    }
  });

  handle('vaults:lockAll', () => {
    manager.lockAll();
    clearClipboardIfOurs();
  });

  // ----- items in the active vault -----
  handle('vault:list', () => manager.active().list(), { requireUnlocked: true });
  handle('vault:save', (item) => manager.active().upsert(item), { requireUnlocked: true });
  handle('vault:delete', (id) => manager.active().remove(id), { requireUnlocked: true });
  handle('vault:changePassword', (current, next) => manager.active().changePassword(current, next), {
    requireUnlocked: true,
  });

  handle(
    'clipboard:copy',
    (text) => {
      if (typeof text !== 'string') throw new Error('Nothing to copy');
      clipboard.writeText(text);
      lastCopied = text;
      clearTimeout(clipboardTimer);
      clipboardTimer = setTimeout(clearClipboardIfOurs, CLIPBOARD_CLEAR_MS);
      return CLIPBOARD_CLEAR_MS / 1000;
    },
    { requireUnlocked: true }
  );

  handle('shell:openExternal', (url) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) throw new Error('Only http(s) links can be opened');
    return shell.openExternal(url);
  });
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  // A second instance must not touch the vault files; it just hands focus to the first one.
  if (!gotInstanceLock) return;
  manager = new VaultManager(app.getPath('userData'));
  registerIpc();

  if (!DEV_URL) Menu.setApplicationMenu(null);
  createWindow();

  // Lock automatically when the computer locks or sleeps.
  powerMonitor.on('lock-screen', lockAndNotify);
  powerMonitor.on('suspend', lockAndNotify);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  clearClipboardIfOurs();
  if (manager) manager.lockAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
