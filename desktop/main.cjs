const { app, BrowserWindow, Menu, session, ipcMain } = require('electron');
const path = require('path');

const APP_URL = process.env.CBT_APP_URL || 'https://cbt.cmsc.workers.dev';
const ALLOWED_ORIGIN = new URL(APP_URL).origin;

let mainWindow = null;
let isExamLocked = false;
let isQuitting = false;
let hasLoadedApp = false;
const pressedKeys = new Set();

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function applyExamLock(locked) {
  isExamLocked = Boolean(locked);
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (isExamLocked) {
    mainWindow.setMenuBarVisibility(false);
    mainWindow.setClosable(false);
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
    mainWindow.setKiosk(true);
    mainWindow.setFullScreen(true);
    mainWindow.focus();
  } else {
    mainWindow.setClosable(true);
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setKiosk(false);
    mainWindow.setFullScreen(false);
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'CBT SMK Al-Hidayah',
    icon: path.join(__dirname, 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: false,
    },
  });

  // Grant camera, microphone, and fullscreen permissions for the CBT origin
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const url = webContents.getURL() || '';
    const isAllowedOrigin = url.startsWith(ALLOWED_ORIGIN) || url.startsWith('file://');
    const allowedPermissions = new Set(['media', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write']);
    callback(isAllowedOrigin && allowedPermissions.has(permission));
  });

  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    const isAllowedOrigin = !requestingOrigin || requestingOrigin === ALLOWED_ORIGIN;
    const allowedPermissions = new Set(['media', 'fullscreen']);
    return isAllowedOrigin && allowedPermissions.has(permission);
  });

  // Block opening external popups or new windows
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // Intercept keyboard shortcuts at Electron/Chromium native level
  mainWindow.webContents.on('before-input-event', (event, input) => {
    const code = input.code || '';
    const keyLower = (input.key || '').toLowerCase();

    if (input.type === 'keyUp') {
      pressedKeys.delete(code);
      pressedKeys.delete(keyLower);
      if (!input.control) pressedKeys.clear();
      return;
    }

    if (input.type !== 'keyDown') return;

    pressedKeys.add(code);
    pressedKeys.add(keyLower);

    // Handle secret Admin/Proctor combination: Control + N + H
    const hasN = pressedKeys.has('KeyN') || pressedKeys.has('n');
    const hasH = pressedKeys.has('KeyH') || pressedKeys.has('h');
    if (input.control && hasN && hasH && !input.isAutoRepeat) {
      event.preventDefault();
      pressedKeys.clear();
      const nextLocked = !isExamLocked;
      applyExamLock(nextLocked);
      if (!mainWindow.isDestroyed()) {
        mainWindow.webContents.send('exam-lock-changed', nextLocked);
      }
      return;
    }

    if (isExamLocked) {
      // Disable Escape, F11, F12, Alt+F4, Ctrl+W, Ctrl+R, Ctrl+N, Ctrl+T, DevTools
      if (
        code === 'Escape' ||
        keyLower === 'escape' ||
        code === 'F11' ||
        code === 'F12' ||
        (input.alt && code === 'F4') ||
        (input.control && (code === 'KeyW' || code === 'KeyR' || code === 'KeyT' || code === 'KeyN' || code === 'KeyH' || code === 'KeyU')) ||
        (input.control && input.shift && (code === 'KeyI' || code === 'KeyJ' || code === 'KeyC'))
      ) {
        event.preventDefault();
      }
    }
  });

  mainWindow.on('blur', () => {
    pressedKeys.clear();
    if (isExamLocked && !mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (isExamLocked && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.focus();
        }
      }, 150);
    }
  });

  mainWindow.on('close', (event) => {
    if (isExamLocked && !isQuitting) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const currentUrl = mainWindow?.webContents.getURL() || '';
    if (currentUrl.startsWith(ALLOWED_ORIGIN)) {
      hasLoadedApp = true;
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, _validatedURL, isMainFrame) => {
    // Ignore benign aborted navigation (-3) or drops after app shell is already loaded
    if (isMainFrame && errorCode !== -3 && !hasLoadedApp) {
      mainWindow.loadFile(path.join(__dirname, 'offline.html'));
    }
  });

  mainWindow.loadURL(APP_URL);
}

ipcMain.on('exam-lock-state', (_event, locked) => {
  applyExamLock(locked);
});

ipcMain.on('reload-app', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.loadURL(APP_URL);
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
