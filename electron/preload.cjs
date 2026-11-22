// Minimal, safe bridge between the desktop shell and the web app.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('lwDesktop', {
  platform: process.platform,
  version: () => ipcRenderer.invoke('lw:version'),
  /** Called with { name, data: Uint8Array } when the OS asks the app to open a file. */
  onOpenFile: (cb) => {
    const handler = (_e, payload) => cb(payload)
    ipcRenderer.on('lw:open-file', handler)
    return () => ipcRenderer.removeListener('lw:open-file', handler)
  },
})
