import type { JSONContent } from '@tiptap/react'
import { EditorState } from '@tiptap/pm/state'
import { useApp } from './state/store'
import type { DocSettings, LWDocument } from './state/types'
import { defaultSettings, pageDims, uid } from './state/types'
import { getEditor } from './editor/commands'
import { repaginate } from './editor/pagination'
import { library } from './io/storage'
import { saveFile, safeName, inFrame, nativeExt } from './io/download'
import { exportHtml, exportMarkdown, importFile, toLWDocument } from './io/formats'
import { tNow } from './i18n'
import { TEMPLATES, templateSettings } from './templates'
import type { Template } from './templates'

const S = () => useApp.getState()

export function askConfirm(text: string) {
  return new Promise<'save' | 'discard' | 'cancel'>((resolve) => S().set({ confirmReq: { text, resolve } }))
}

export function currentDocument(): LWDocument | null {
  const ed = getEditor()
  if (!ed) return null
  const s = S()
  return toLWDocument(s.docId, s.title || tNow('doc.untitled'), s.settings, ed.getJSON(), createdAt)
}
let createdAt = Date.now()

function resetHistory() {
  const ed = getEditor()
  if (!ed) return
  const st = EditorState.create({ doc: ed.state.doc, plugins: ed.state.plugins, schema: ed.state.schema })
  ed.view.updateState(st)
  requestAnimationFrame(() => repaginate(ed.view))
}

export function loadContent(opts: { id?: string; title: string; settings: DocSettings; json?: JSONContent; html?: string; created?: number }) {
  const ed = getEditor()
  if (!ed) return
  S().set({ docId: opts.id || uid(), title: opts.title, settings: opts.settings, dirty: false, lastSaved: opts.id ? Date.now() : null, screen: 'editor', backstage: null })
  createdAt = opts.created || Date.now()
  ed.commands.setContent(opts.json || opts.html || '<p></p>', { emitUpdate: false })
  resetHistory()
  ed.commands.focus('start')
  rememberLast()
}

async function guardUnsaved(): Promise<boolean> {
  const s = S()
  if (!s.dirty || s.autosave) { if (s.dirty) await saveToLibrary(true); return true }
  const r = await askConfirm(tNow('msg.confirmDiscard'))
  if (r === 'cancel') return false
  if (r === 'save') await saveToLibrary(false)
  return true
}

export async function newDocument(t?: Template) {
  if (!(await guardUnsaved())) return
  const tpl = t || TEMPLATES[0]
  const lang = S().lang
  const settings = t ? templateSettings(tpl) : defaultSettings(lang === 'en' ? 'ltr' : 'rtl', lang)
  loadContent({ title: t && t.id !== 'blank' ? tNow(tpl.key) : '', settings, html: tpl.html })
}

export async function openDocumentFromLibrary(id: string) {
  if (!(await guardUnsaved())) return
  const d = await library.get(id)
  if (!d) return
  loadContent({ id: d.id, title: d.title, settings: { ...defaultSettings(), ...d.settings }, json: d.content, created: d.created })
}

export function pickFile() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.lwrite,.json,.docx,.html,.htm,.md,.markdown,.txt'
  input.onchange = () => { const f = input.files?.[0]; if (f) openFile(f) }
  input.click()
}

export async function openFile(file: File) {
  if (!(await guardUnsaved())) return
  try {
    const r = await importFile(file, S().lang)
    if (r.lw) loadContent({ id: r.lw.id, title: r.lw.title, settings: r.lw.settings, json: r.lw.content, created: r.lw.created })
    else loadContent({ title: r.title, settings: r.settings || defaultSettings(), json: r.json, html: r.html })
    S().set({ dirty: true })
    S().toast(r.note ? tNow(r.note) : tNow('imp.done', { name: file.name }), 'success')
  } catch (e: any) {
    S().toast(e?.message === 'unsupported' ? tNow('imp.unsupported') : tNow('imp.failed', { err: e?.message || String(e) }), 'error')
  }
}

export async function saveToLibrary(silent = false, version = !silent) {
  const doc = currentDocument()
  if (!doc) return
  try {
    await library.save(doc)
    if (version) await library.addVersion(doc)
    S().set({ dirty: false, lastSaved: Date.now() })
    rememberLast()
    if (!silent) S().toast(tNow('file.savedLibrary'), 'success')
  } catch (e: any) {
    S().toast(tNow('exp.failed', { err: e?.message || String(e) }), 'error')
  }
}

function rememberLast() { library.setMeta('lastDoc', S().docId).catch(() => {}) }

/** Snapshot for crash recovery, written even when AutoSave is off. */
export function writeRecovery() {
  const doc = currentDocument()
  if (doc) library.setMeta('recovery', doc).catch(() => {})
}

export type ExportKind = 'lwrite' | 'docx' | 'html' | 'md' | 'txt' | 'pdf'

export async function exportAs(kind: ExportKind) {
  const ed = getEditor()
  if (!ed) return
  const s = S()
  const title = s.title || tNow('doc.untitled')
  const base = safeName(title)
  try {
    let name = '', data: Blob | string
    switch (kind) {
      case 'pdf': return printDocument()
      case 'lwrite': name = base + nativeExt(); data = JSON.stringify(currentDocument()); break
      case 'docx': {
        const { exportDocx } = await import('./io/docx')
        name = base + '.docx'
        data = await exportDocx(ed.getJSON(), s.settings, title, { page: tNow('pn.pageWord'), of: tNow('pn.ofWord') })
        break
      }
      case 'html': name = base + '.html'; data = exportHtml(ed.getHTML(), s.settings, title, s.settings.proofLang); break
      case 'md': name = base + '.md'; data = exportMarkdown(ed.getHTML()); break
      case 'txt': name = base + '.txt'; data = ed.getText({ blockSeparator: '\n\n' }); break
    }
    const r = await saveFile(name, data)
    s.toast(r === 'declined' ? tNow('exp.declined') : tNow('exp.done', { name }), r === 'declined' ? 'info' : 'success')
  } catch (e: any) {
    console.error(e)
    s.toast(tNow('exp.failed', { err: e?.message || String(e) }), 'error')
  }
}

/**
 * Print / PDF: re-lay the pages edge-to-edge at 100% with no gaps so every on-screen page maps
 * to exactly one sheet; headers, footers, page numbers, watermark and page colour all print.
 */
export function printDocument() {
  if (inFrame && window.claude) { S().toast(tNow('msg.printBlocked'), 'info'); return }
  const s = S()
  if (s.view !== 'print') s.set({ view: 'print' })
  s.set({ printing: true, backstage: null })
  const done = () => { window.removeEventListener('afterprint', done); S().set({ printing: false }) }
  window.addEventListener('afterprint', done)
  setTimeout(() => { window.print(); setTimeout(() => { if (S().printing) done() }, 500) }, 350)
}

// ---- zoom ----------------------------------------------------------------------
export function setZoom(z: number) { S().set({ zoom: Math.max(0.25, Math.min(4, Math.round(z * 100) / 100)), zoomMode: 'custom' }) }
export function fitZoom(mode: 'pageWidth' | 'onePage') {
  const canvas = document.querySelector('.lw-canvas') as HTMLElement | null
  if (!canvas) return
  const { w, h } = pageDims(S().settings)
  const pad = canvas.clientWidth < 700 ? 16 : 48
  const cw = canvas.clientWidth - pad, ch = canvas.clientHeight - pad
  const z = mode === 'pageWidth' ? cw / w : Math.min(cw / w, ch / h)
  S().set({ zoom: Math.max(0.25, Math.min(4, Math.floor(z * 100) / 100)), zoomMode: mode })
}

export async function recoverOnStart(): Promise<LWDocument | null> {
  try {
    const rec = await library.getMeta<LWDocument>('recovery')
    const lastId = await library.getMeta<string>('lastDoc')
    const saved = rec ? await library.get(rec.id) : lastId ? await library.get(lastId) : undefined
    if (rec && (!saved || saved.modified < rec.modified)) return rec
    return saved || null
  } catch { return null }
}
