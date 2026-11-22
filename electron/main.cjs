// Lasteast Write — desktop shell (Electron).
// Loads the same single-file web app from dist/index.html, so the desktop and web
// versions are always identical. Adds native file opening (.lwrite / .docx / …),
// a single-instance window, and opens external links in the system browser.
const { app, BrowserWindow, shell, ipcMain, Menu } = require('electron')
const path = require('node:path')
const fs = require('node:fs')

const OPENABLE = /\.(lwrite|lwrite\.json|docx|html?|md|markdown|txt)$/i
let win = null
let pendingFile = null

function fileFromArgs(argv) {
  return argv.slice(1).find((a) => OPENABLE.test(a) && fs.existsSync(a)) || null
}

function sendFile(filePath) {
  if (!filePath) return
  if (!win || win.webContents.isLoading()) { pendingFile = filePath; return }
  try {
    const data = fs.readFileSync(filePath)
    win.webContents.send('lw:open-file', { name: path.basename(filePath), data })
  } catch (e) {
    console.error('Could not read', filePath, e)
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'Lasteast Write',
    backgroundColor: '#eef3fc',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  })
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  win.webContents.on('did-finish-load', () => { if (pendingFile) { const f = pendingFile; pendingFile = null; sendFile(f) } })

  // Links in documents open in the user's browser, never inside the app window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url) }
  })
  // Spell-check languages for English, Hebrew and Arabic documents (Windows/Linux; macOS uses the system checker).
  try { win.webContents.session.setSpellCheckerLanguages(['en-US', 'he', 'ar']) } catch { /* not supported on this platform */ }
}

// macOS: files opened from Finder arrive before or after the window exists.
app.on('open-file', (e, filePath) => { e.preventDefault(); sendFile(filePath) })

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus() }
    sendFile(fileFromArgs(argv))
  })
  app.whenReady().then(() => {
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
    ipcMain.handle('lw:version', () => app.getVersion())
    createWindow()
    pendingFile = pendingFile || fileFromArgs(process.argv)
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
