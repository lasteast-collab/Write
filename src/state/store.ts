import { create } from 'zustand'
import type { DocSettings, Lang, ViewMode } from './types'
import { defaultSettings, uid } from './types'

export type DialogName =
  | null | 'find' | 'goto' | 'link' | 'table' | 'symbol' | 'headerFooter' | 'pageSetup' | 'wordCount'
  | 'settings' | 'shortcuts' | 'about' | 'watermark' | 'paragraph' | 'font' | 'imageProps' | 'customSize'

export interface Toast { id: string; text: string; kind: 'info' | 'success' | 'error' }
export interface ClipItem { id: string; text: string; html: string }

export const QAT_ALL = ['save', 'undo', 'redo', 'print', 'new', 'open', 'find', 'exportDocx'] as const
export type QatItem = typeof QAT_ALL[number]

/** Phone-sized screen: documents open in a reflowing view and pages fit the screen width. */
export const isPhone = () => { try { return window.matchMedia('(max-width: 700px)').matches } catch { return false } }

const prefs = (() => {
  try { return JSON.parse(localStorage.getItem('lw.prefs') || '{}') } catch { return {} }
})()

export interface AppState {
  lang: Lang
  theme: 'light' | 'dark'
  screen: 'splash' | 'start' | 'editor'
  view: ViewMode
  zoom: number
  zoomMode: 'custom' | 'pageWidth' | 'onePage'
  showRuler: boolean
  showNav: boolean
  showMarks: boolean
  showAI: boolean
  focusMode: boolean
  ribbonCollapsed: boolean
  activeTab: string
  backstage: string | null
  dialog: DialogName
  dialogArg: any
  toasts: Toast[]
  qat: QatItem[]
  autosave: boolean
  spellcheck: boolean
  printing: boolean
  pageCount: number
  currentPage: number
  // document
  docId: string
  title: string
  settings: DocSettings
  dirty: boolean
  lastSaved: number | null
  clipboard: ClipItem[]
  painter: null | { marks: any[]; para: Record<string, any> }
  pastePlainOnce: boolean
  confirmReq: null | { text: string; resolve: (v: 'save' | 'discard' | 'cancel') => void }
  aiSeed: null | { action?: string; text?: string }
  set:(p: Partial<AppState>) => void
  setSettings: (p: Partial<DocSettings>) => void
  toast: (text: string, kind?: Toast['kind']) => void
  openDialog: (d: DialogName, arg?: any) => void
}

export const useApp = create<AppState>((set, get) => ({
  lang: prefs.lang || 'en',
  theme: prefs.theme || 'light',
  screen: 'splash',
  view: isPhone() ? 'web' : 'print',
  zoom: 1,
  zoomMode: isPhone() ? 'pageWidth' : 'custom',
  showRuler: prefs.showRuler ?? !isPhone(),
  showNav: prefs.showNav ?? false,
  showMarks: false,
  showAI: false,
  focusMode: false,
  ribbonCollapsed: false,
  activeTab: 'home',
  backstage: null,
  dialog: null,
  dialogArg: null,
  toasts: [],
  qat: prefs.qat || ['save', 'undo', 'redo', 'print'],
  autosave: prefs.autosave ?? true,
  spellcheck: prefs.spellcheck ?? true,
  printing: false,
  pageCount: 1,
  currentPage: 1,
  docId: uid(),
  title: '',
  settings: defaultSettings(),
  dirty: false,
  lastSaved: null,
  clipboard: [],
  painter: null,
  pastePlainOnce: false,
  confirmReq: null,
  aiSeed: null,
  set:(p) => set(p),
  setSettings: (p) => set({ settings: { ...get().settings, ...p }, dirty: true }),
  toast: (text, kind = 'info') => {
    const id = uid()
    set({ toasts: [...get().toasts, { id, text, kind }] })
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.id !== id) }), 3600)
  },
  openDialog: (dialog, dialogArg = null) => set({ dialog, dialogArg }),
}))

useApp.subscribe((s) => {
  try {
    localStorage.setItem('lw.prefs', JSON.stringify({
      lang: s.lang, theme: s.theme, showRuler: s.showRuler, showNav: s.showNav, qat: s.qat, autosave: s.autosave, spellcheck: s.spellcheck,
    }))
  } catch { /* storage unavailable */ }
})
