import type { JSONContent } from '@tiptap/react'

export type Lang = 'en' | 'he' | 'ar'
export type Dir = 'ltr' | 'rtl'
export type ViewMode = 'print' | 'web' | 'read'
export type Align = 'left' | 'center' | 'right'

export interface Margins { top: number; right: number; bottom: number; left: number } // mm

export interface HeaderFooter { text: string; align: Align }

export interface PageNumbers {
  position: 'none' | 'header' | 'footer'
  align: Align
  format: 'n' | 'page-n' | 'n-of-N'
}

export interface DocSettings {
  paper: string            // 'A4' | 'Letter' | ... | 'Custom'
  width: number            // mm (portrait width)
  height: number           // mm (portrait height)
  orientation: 'portrait' | 'landscape'
  margins: Margins
  header: HeaderFooter
  footer: HeaderFooter
  pageNumbers: PageNumbers
  differentFirstPage: boolean
  pageColor: string
  pageBorder: 'none' | 'thin' | 'double' | 'thick'
  watermark: string
  themeId: string
  bodyFont: string
  headingFont: string
  headingColor: string
  fontSize: number          // pt
  spacingPreset: string     // id
  defaultDir: Dir
  proofLang: Lang
}

export interface LWDocument {
  format: 'lasteast-write'
  version: 1
  id: string
  title: string
  created: number
  modified: number
  settings: DocSettings
  content: JSONContent
}

export const PAPER_SIZES: Record<string, [number, number]> = {
  A3: [297, 420],
  A4: [210, 297],
  A5: [148, 210],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  Executive: [184.15, 266.7],
}

export const MARGIN_PRESETS: Record<string, Margins> = {
  normal: { top: 25.4, right: 25.4, bottom: 25.4, left: 25.4 },
  narrow: { top: 12.7, right: 12.7, bottom: 12.7, left: 12.7 },
  moderate: { top: 25.4, right: 19.05, bottom: 25.4, left: 19.05 },
  wide: { top: 25.4, right: 50.8, bottom: 25.4, left: 50.8 },
}

export const SPACING_PRESETS: Record<string, { after: number; line: number }> = {
  default: { after: 8, line: 1.15 },
  none: { after: 0, line: 1 },
  compact: { after: 4, line: 1 },
  tight: { after: 6, line: 1.15 },
  open: { after: 10, line: 1.5 },
  relaxed: { after: 6, line: 1.5 },
  double: { after: 8, line: 2 },
}

export function defaultSettings(dir: Dir = 'ltr', lang: Lang = 'en'): DocSettings {
  const rtl = dir === 'rtl'
  return {
    paper: 'A4', width: 210, height: 297, orientation: 'portrait',
    margins: { ...MARGIN_PRESETS.normal },
    header: { text: '', align: 'center' },
    footer: { text: '', align: 'center' },
    pageNumbers: { position: 'footer', align: 'center', format: 'n' },
    differentFirstPage: false,
    pageColor: '#ffffff',
    pageBorder: 'none',
    watermark: '',
    themeId: lang === 'ar' ? 'naskh' : lang === 'he' ? 'frank' : 'lasteast',
    bodyFont: lang === 'ar' ? 'Noto Naskh Arabic' : lang === 'he' ? 'David' : 'Aptos',
    headingFont: lang === 'ar' ? 'Noto Sans Arabic' : lang === 'he' ? 'FrankRuehl' : 'Aptos Display',
    headingColor: '#1d4fa3',
    fontSize: rtl ? 12 : 11,
    spacingPreset: 'default',
    defaultDir: dir,
    proofLang: lang,
  }
}

export const mmToPx = (mm: number) => (mm * 96) / 25.4
export const pxToMm = (px: number) => (px * 25.4) / 96

export function pageDims(s: DocSettings) {
  const land = s.orientation === 'landscape'
  const wmm = land ? s.height : s.width
  const hmm = land ? s.width : s.height
  return { w: mmToPx(wmm), h: mmToPx(hmm), wmm, hmm }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
