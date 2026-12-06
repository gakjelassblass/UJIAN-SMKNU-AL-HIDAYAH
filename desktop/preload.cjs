const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronExamBridge', {
  isDesktopApp: true,
  setExamLock: (locked) => {
    ipcRenderer.send('exam-lock-state', Boolean(locked));
  },
  reloadApp: () => {
    ipcRenderer.send('reload-app');
  },
  onShortcutLockChanged: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, isLocked) => callback(Boolean(isLocked));
    ipcRenderer.on('exam-lock-changed', listener);
    return () => ipcRenderer.removeListener('exam-lock-changed', listener);
  },
});
