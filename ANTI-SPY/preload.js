const { contextBridge, ipcRenderer, shell } = require('electron');

contextBridge.exposeInMainWorld('dbAPI', {
  getOptions: () => ipcRenderer.invoke('get-options'),
  saveOptions: (options) => ipcRenderer.invoke('save-options', options),
  resetOptions: () => ipcRenderer.invoke('reset-options'),
  openExternal: (url) => shell.openExternal(url)
});
