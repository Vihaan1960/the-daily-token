// Exposes a tiny, read-only bridge to the web app. Nothing else from Node reaches the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dailyToken', {
  desktop: true,
  siteUrl: ipcRenderer.sendSync('dt:site') || '',
  getJSON: (name) => ipcRenderer.invoke('dt:getJSON', String(name)),
});
