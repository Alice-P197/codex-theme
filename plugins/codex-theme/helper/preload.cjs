'use strict';
const { contextBridge, ipcRenderer } = require('electron');
function subscribe(channel, cb) { const fn = (_e, p) => { try { cb(p); } catch {} }; ipcRenderer.on(channel, fn); return () => ipcRenderer.removeListener(channel, fn); }
contextBridge.exposeInMainWorld('studio', {
  getState: () => ipcRenderer.invoke('theme:get-state'),
  overlay: { onState: cb => subscribe('theme:state', cb), onReading: cb => subscribe('theme:reading', cb) }
});
