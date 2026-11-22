import type { JSONContent } from '@tiptap/react'
import TurndownService from 'turndown'
import { marked } from 'marked'
import type { DocSettings, LWDocument } from '../state/types'
import { defaultSettings, uid, pageDims } from '../state/types'
import { docCss } from '../editor/docStyles'
import { fontUrlsFor, fontNameFromCss } from '../state/fonts'
import { hasRtl } from '../editor/commands'
import { strongDir } from '../editor/extensions'

export function toLWDocument(id: string, title: string, settings: DocSettings, content: JSONContent, created?: number): LWDocument {
  return { format: 'lasteast-write', version: 1, id, title, created: created || Date.now(), modified: Date.now(), settings, content }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

/** Bake the editor's automatic paragraph direction into exported HTML. */
export function withBidi(html: string) {
  const d = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  d.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th').forEach((el) => {
    if (el.hasAttribute('dir')) return
    const dir = strongDir(el.textContent || '')
    if (dir) el.setAttribute('dir', dir)
  })
  return d.body.firstElementChild!.innerHTML
}

export function exportHtml(bodyHtml: string, s: DocSettings, title: string, lang: string) {
  bodyHtml = withBidi(bodyHtml)
  const { wmm } = pageDims(s)
  const m = s.margins
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${s.defaultDir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Lasteast Write">
<title>${esc(title)}</title>
${fontUrlsFor([s.bodyFont, s.headingFont, ...[...bodyHtml.matchAll(/font-family:\s*([^;"]+)/g)].map((m) => fontNameFromCss(m[1].replace(/&quot;/g, "'")))]).map((u) => `<link rel="stylesheet" href="${u}">`).join('\n')}
<style>
body{margin:0;background:#eef1f6}
.page{box-sizing:border-box;max-width:${wmm}mm;margin:24px auto;background:${s.pageColor};padding:${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm;box-shadow:0 1px 4px rgba(0,0,0,.15)}
.hf{color:#6b7280;font-size:9pt;margin-bottom:12pt}
@media print{body{background:none}.page{box-shadow:none;margin:0;max-width:none;padding:0}@page{size:${s.orientation === 'landscape' ? s.height : s.width}mm ${s.orientation === 'landscape' ? s.width : s.height}mm;margin:${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm}}
.lw-page-break{break-after:page}
${docCss(s)}
</style>
</head>
<body>
<div class="page lw-doc" dir="${s.defaultDir}">
${s.header.text ? `<div class="hf" style="text-align:${s.header.align}">${esc(s.header.text.replace(/\{(PAGE|PAGES)\}/g, '').replace('{TITLE}', title).replace('{DATE}', new Date().toLocaleDateString()))}</div>` : ''}
${bodyHtml}
</div>
</body>
</html>`
}

export function exportMarkdown(html: string) {
  const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*' })
  td.addRule('pageBreak', { filter: (n) => (n as HTMLElement).getAttribute?.('data-type') === 'page-break', replacement: () => '\n\n---\n\n' })
  td.addRule('toc', {
    filter: (n) => (n as HTMLElement).getAttribute?.('data-type') === 'toc',
    replacement: (_c, n) => {
      const items = JSON.parse((n as HTMLElement).getAttribute('data-items') || '[]') as { text: string; level: number }[]
      return '\n\n' + items.map((i) => `${'  '.repeat(i.level - 1)}- ${i.text}`).join('\n') + '\n\n'
    },
  })
  td.addRule('dbl', { filter: (n) => n.nodeName === 'U', replacement: (c) => `<u>${c}</u>` })
  td.addRule('mark', { filter: ['mark'], replacement: (c) => `==${c}==` })
  td.addRule('table', {
    filter: ['table'],
    replacement: (_c, n) => {
      const rows = [...(n as HTMLTableElement).querySelectorAll('tr')].map((r) => [...r.children].map((c) => (c.textContent || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim()))
      if (!rows.length) return ''
      const cols = Math.max(...rows.map((r) => r.length))
      const line = (r: string[]) => '| ' + Array.from({ length: cols }, (_, i) => r[i] || '').join(' | ') + ' |'
      return '\n\n' + [line(rows[0]), '| ' + Array(cols).fill('---').join(' | ') + ' |', ...rows.slice(1).map(line)].join('\n') + '\n\n'
    },
  })
  return td.turndown(html)
}

export interface Imported { title: string; html?: string; json?: JSONContent; settings?: DocSettings; note?: string; lw?: LWDocument }


export async function importFile(file: File, lang: 'en' | 'he' | 'ar'): Promise<Imported> {
  const name = file.name
  const base = name.replace(/\.(lwrite\.json|lwrite|docx|html?|md|markdown|txt|json)$/i, '')
  const ext = (name.match(/\.(lwrite\.json|lwrite|docx|html?|md|markdown|txt|json|doc|rtf|odt)$/i)?.[1] || '').toLowerCase()
  const guessDir = (text: string) => {
    const r = (text.match(/[֐-ࣿ]/g) || []).length
    const l = (text.match(/[A-Za-z]/g) || []).length
    return r > l ? 'rtl' : 'ltr'
  }
  const settingsFor = (text: string) => {
    const dir = guessDir(text)
    const l = dir === 'rtl' ? (/[؀-ۿ]/.test(text) ? 'ar' : 'he') : lang === 'en' ? 'en' : 'en'
    return defaultSettings(dir, l as any)
  }
  if (ext === 'lwrite' || ext === 'lwrite.json' || ext === 'json') {
    const doc = JSON.parse(await file.text()) as LWDocument
    if (doc.format !== 'lasteast-write') throw new Error('Not a Lasteast Write document')
    return { title: doc.title || base, lw: { ...doc, settings: { ...defaultSettings(), ...doc.settings } } }
  }
  if (ext === 'docx') {
    const mammoth = (await import('mammoth/mammoth.browser.js')).default
    const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
      styleMap: ["p[style-name='Title'] => p.lw-s-title:fresh", "p[style-name='Subtitle'] => p.lw-s-subtitle:fresh", "p[style-name='Intense Quote'] => blockquote.lw-s-intense > p:fresh", "p[style-name='Quote'] => blockquote > p:fresh"],
    })
    let html: string = res.value
    html = html.replace(/<p class="lw-s-(title|subtitle)">/g, '<p data-style="$1">').replace(/<blockquote class="lw-s-intense">/g, '<blockquote data-style="intense">')
    const text = html.replace(/<[^>]+>/g, ' ')
    return { title: base, html, settings: settingsFor(text), note: 'imp.docxNote' }
  }
  if (ext === 'html' || ext === 'htm') {
    const raw = await file.text()
    const dom = new DOMParser().parseFromString(raw, 'text/html')
    dom.querySelectorAll('script,style,link,meta,iframe,object,embed').forEach((n) => n.remove())
    const root = dom.querySelector('.lw-doc') || dom.body
    return { title: dom.title || base, html: root.innerHTML, settings: settingsFor(root.textContent || '') }
  }
  if (ext === 'md' || ext === 'markdown') {
    const raw = await file.text()
    const html = await marked.parse(raw.replace(/==([^=]+)==/g, '<mark>$1</mark>'), { gfm: true, breaks: false })
    return { title: base, html, settings: settingsFor(raw) }
  }
  if (ext === 'txt' || file.type.startsWith('text/')) {
    const raw = await file.text()
    const json: JSONContent = {
      type: 'doc',
      content: raw.replace(/\r\n?/g, '\n').split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
    }
    return { title: base, json, settings: settingsFor(raw) }
  }
  throw new Error('unsupported')
}

export function newDocId() { return uid() }
export { hasRtl }
