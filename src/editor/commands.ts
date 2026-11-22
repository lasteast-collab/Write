import type { Editor, JSONContent } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import type { LayoutInfo } from './pagination'
import type { TocItem } from './extensions'

// ---- shared editor instance -------------------------------------------------
let current: Editor | null = null
export const setEditor = (e: Editor | null) => { current = e }
export const getEditor = () => current
export let layout: LayoutInfo = { pages: 1, blockPages: [] }
export const setLayout = (l: LayoutInfo) => { layout = l }

export function pageOfPos(pos: number): number {
  let p = 0
  for (const b of layout.blockPages) { if (b.pos <= pos) p = b.page; else break }
  return p + 1
}

// ---- styles ------------------------------------------------------------------
export const STYLE_IDS = ['normal', 'nospacing', 'title', 'subtitle', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'quote', 'intense'] as const
export type StyleId = typeof STYLE_IDS[number]

export function applyStyle(ed: Editor, id: StyleId) {
  const c = ed.chain().focus()
  if (ed.isActive('blockquote') && id !== 'quote' && id !== 'intense') c.lift('blockquote')
  if (id.startsWith('h')) {
    c.setNode('heading', { level: Number(id.slice(1)) }).setParagraphAttr('styleName', null).run()
    return
  }
  if (id === 'quote' || id === 'intense') {
    c.setNode('paragraph').setParagraphAttr('styleName', null)
    if (!ed.isActive('blockquote')) c.wrapIn('blockquote')
    c.updateAttributes('blockquote', { styleName: id === 'intense' ? 'intense' : null }).run()
    return
  }
  c.setNode('paragraph').setParagraphAttr('styleName', id === 'normal' ? null : id).run()
}

export function currentStyle(ed: Editor): StyleId {
  if (ed.isActive('blockquote')) return ed.getAttributes('blockquote').styleName === 'intense' ? 'intense' : 'quote'
  for (let l = 1; l <= 6; l++) if (ed.isActive('heading', { level: l })) return ('h' + l) as StyleId
  const s = ed.getAttributes('paragraph').styleName
  return (s && (STYLE_IDS as readonly string[]).includes(s) ? s : 'normal') as StyleId
}

// ---- text transforms --------------------------------------------------------
export type CaseMode = 'upper' | 'lower' | 'title' | 'sentence' | 'toggle'
export function changeCase(ed: Editor, mode: CaseMode, locale: string) {
  const { state } = ed
  let { from, to } = state.selection
  if (from === to) { // whole word under cursor
    const $p = state.selection.$from
    const text = $p.parent.textContent
    let a = $p.parentOffset, b = a
    while (a > 0 && /[\p{L}\p{N}]/u.test(text[a - 1])) a--
    while (b < text.length && /[\p{L}\p{N}]/u.test(text[b])) b++
    from = $p.start() + a; to = $p.start() + b
  }
  const tr = state.tr
  const parts: { from: number; to: number; text: string; marks: any }[] = []
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return true
    const s = Math.max(from, pos), e = Math.min(to, pos + node.text!.length)
    parts.push({ from: s, to: e, text: node.text!.slice(s - pos, e - pos), marks: node.marks })
    return false
  })
  let atSentenceStart = true
  for (const p of parts) {
    let t = p.text
    if (mode === 'upper') t = t.toLocaleUpperCase(locale)
    else if (mode === 'lower') t = t.toLocaleLowerCase(locale)
    else if (mode === 'toggle') t = [...t].map((ch) => (ch === ch.toLocaleUpperCase(locale) ? ch.toLocaleLowerCase(locale) : ch.toLocaleUpperCase(locale))).join('')
    else if (mode === 'title') t = t.toLocaleLowerCase(locale).replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_m, a, b) => a + b.toLocaleUpperCase(locale))
    else if (mode === 'sentence') {
      t = [...t.toLocaleLowerCase(locale)].map((ch) => {
        if (atSentenceStart && /\p{L}/u.test(ch)) { atSentenceStart = false; return ch.toLocaleUpperCase(locale) }
        if (/[.!?]/.test(ch)) atSentenceStart = true
        return ch
      }).join('')
    }
    p.text = t
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]
    if (p.text) tr.replaceWith(p.from, p.to, state.schema.text(p.text, p.marks))
  }
  tr.setSelection(TextSelection.create(tr.doc, from, tr.mapping.map(to)))
  ed.view.dispatch(tr)
  ed.commands.focus()
}

/** Sort the selected paragraphs alphabetically (locale aware). */
export function sortParagraphs(ed: Editor, desc: boolean, locale: string) {
  const { state } = ed
  const { $from, $to } = state.selection
  // Inside a list: sort the list items; otherwise sort top-level paragraphs in the range.
  const depth = $from.sharedDepth($to.pos)
  let parent = $from.node(depth)
  let start = $from.index(depth), end = $to.index(depth) + 1
  let base = depth === 0 ? 0 : $from.start(depth)
  if (parent.type.name === 'listItem' || parent.isTextblock) {
    for (let d = depth; d >= 0; d--) {
      const n = $from.node(d)
      if (n.type.name === 'bulletList' || n.type.name === 'orderedList' || d === 0) {
        parent = n; base = d === 0 ? 0 : $from.start(d)
        start = $from.index(d); end = $to.index(d) + 1
        if (n.type.name !== 'doc' && state.selection.empty) { start = 0; end = n.childCount }
        break
      }
    }
  }
  const nodes: any[] = []
  for (let i = start; i < end; i++) nodes.push(parent.child(i))
  if (nodes.length < 2) return false
  const coll = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  const sorted = [...nodes].sort((a, b) => coll.compare(a.textContent, b.textContent) * (desc ? -1 : 1))
  let from = base
  for (let i = 0; i < start; i++) from += parent.child(i).nodeSize
  const to = from + nodes.reduce((s, n) => s + n.nodeSize, 0)
  ed.view.dispatch(state.tr.replaceWith(from, to, sorted))
  return true
}

export function textToTable(ed: Editor) {
  const { state } = ed
  const { from, to } = state.selection
  const rows: string[][] = []
  let first = -1, last = -1
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === 'paragraph') {
      if (first < 0) first = pos
      last = pos + node.nodeSize
      const t = node.textContent
      const sep = t.includes('\t') ? '\t' : t.includes(';') ? ';' : ','
      rows.push(t.split(sep).map((s) => s.trim()))
      return false
    }
    return true
  })
  if (!rows.length) return false
  const cols = Math.max(...rows.map((r) => r.length))
  const json: JSONContent = {
    type: 'table',
    content: rows.map((r, ri) => ({
      type: 'tableRow',
      content: Array.from({ length: cols }, (_, ci) => ({
        type: ri === 0 ? 'tableHeader' : 'tableCell',
        content: [{ type: 'paragraph', content: r[ci] ? [{ type: 'text', text: r[ci] }] : [] }],
      })),
    })),
  }
  ed.chain().focus().insertContentAt({ from: first, to: last }, json).run()
  return true
}

function findTable(ed: Editor) {
  const $f = ed.state.selection.$from
  for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'table') return { node: $f.node(d), pos: $f.before(d), depth: d }
  return null
}

export function tableToText(ed: Editor) {
  const t = findTable(ed)
  if (!t) return false
  const paras: JSONContent[] = []
  t.node.forEach((row) => {
    const cells: string[] = []
    row.forEach((cell) => cells.push(cell.textContent))
    paras.push({ type: 'paragraph', content: cells.join('\t') ? [{ type: 'text', text: cells.join('\t') }] : [] })
  })
  ed.chain().focus().insertContentAt({ from: t.pos, to: t.pos + t.node.nodeSize }, paras).run()
  return true
}

/** Sort table body rows by the column containing the cursor. Header rows stay on top. */
export function sortTable(ed: Editor, desc: boolean, locale: string) {
  const t = findTable(ed)
  if (!t) return false
  const $f = ed.state.selection.$from
  let col = 0
  for (let d = $f.depth; d > t.depth; d--) if ($f.node(d).type.name === 'tableRow') { col = $f.index(d); break }
  const rows: any[] = []
  t.node.forEach((r) => rows.push(r))
  const head = rows.filter((r) => r.firstChild?.type.name === 'tableHeader')
  const body = rows.filter((r) => r.firstChild?.type.name !== 'tableHeader')
  const coll = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  const txt = (r: any) => (col < r.childCount ? r.child(col).textContent : '')
  body.sort((a, b) => coll.compare(txt(a), txt(b)) * (desc ? -1 : 1))
  const table = t.node.type.create(t.node.attrs, [...head, ...body])
  ed.view.dispatch(ed.state.tr.replaceWith(t.pos, t.pos + t.node.nodeSize, table))
  return true
}

// ---- table of contents ------------------------------------------------------
export function collectHeadings(ed: Editor) {
  const out: { text: string; level: number; pos: number; index: number }[] = []
  let i = 0
  ed.state.doc.descendants((n, pos) => {
    if (n.type.name === 'heading') { out.push({ text: n.textContent, level: n.attrs.level, pos, index: i++ }); return false }
    return n.type.name !== 'toc'
  })
  return out
}

export function tocItems(ed: Editor, maxLevel = 3): TocItem[] {
  return collectHeadings(ed).filter((h) => h.level <= maxLevel && h.text.trim())
    .map((h) => ({ text: h.text, level: h.level, page: pageOfPos(h.pos), index: h.index }))
}

export function insertToc(ed: Editor, title: string) {
  ed.chain().focus().insertContent([{ type: 'toc', attrs: { items: tocItems(ed), title } }, { type: 'paragraph' }]).run()
  // Page numbers settle after pagination; refresh once layout has run.
  setTimeout(() => updateToc(ed), 250)
}

export function updateToc(ed: Editor) {
  const tr = ed.state.tr
  let found = false
  ed.state.doc.descendants((n, pos) => {
    if (n.type.name === 'toc') { tr.setNodeMarkup(pos, undefined, { ...n.attrs, items: tocItems(ed) }); found = true }
    return false
  })
  if (found) ed.view.dispatch(tr)
  return found
}

export function removeToc(ed: Editor) {
  const tr = ed.state.tr
  const ranges: [number, number][] = []
  ed.state.doc.descendants((n, pos) => { if (n.type.name === 'toc') ranges.push([pos, pos + n.nodeSize]); return false })
  ranges.reverse().forEach(([a, b]) => tr.delete(a, b))
  if (ranges.length) ed.view.dispatch(tr)
  return ranges.length > 0
}

export function scrollToHeading(ed: Editor, index: number) {
  const h = collectHeadings(ed).find((x) => x.index === index)
  if (!h) return
  ed.chain().focus().setTextSelection(h.pos + 1).run()
  const dom = ed.view.nodeDOM(h.pos) as HTMLElement | null
  dom?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

// ---- format painter ---------------------------------------------------------
export function captureFormat(ed: Editor) {
  const marks = ed.state.selection.$from.marks().map((m) => m.toJSON())
  const p = ed.state.selection.$from.parent
  const para: Record<string, any> = {}
  for (const k of ['textAlign', 'dir', 'lineHeight', 'indent', 'shading', 'spaceBefore', 'spaceAfter']) if (k in p.attrs) para[k] = p.attrs[k]
  return { marks, para }
}

export function applyFormat(ed: Editor, f: { marks: any[]; para: Record<string, any> }) {
  const { state } = ed
  const { from, to } = state.selection
  const tr = state.tr
  tr.removeMark(from, to)
  for (const m of f.marks) tr.addMark(from, to, state.schema.markFromJSON(m))
  state.doc.nodesBetween(from, to, (n, pos) => {
    if (n.type.name === 'paragraph' || n.type.name === 'heading') tr.setNodeMarkup(pos, undefined, { ...n.attrs, ...f.para })
  })
  ed.view.dispatch(tr)
}

// ---- misc --------------------------------------------------------------------
export function stats(ed: Editor) {
  const text = ed.state.doc.textBetween(0, ed.state.doc.content.size, '\n', ' ')
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’\-׳״"]*/gu) || []).length
  let paragraphs = 0, lines = 0
  ed.state.doc.descendants((n) => { if (n.isTextblock) { lines++; if (n.textContent.trim()) paragraphs++ } return true })
  return {
    words,
    chars: text.replace(/\n/g, '').length,
    charsNoSpaces: text.replace(/\s/g, '').length,
    paragraphs,
    lines,
    readingMinutes: Math.max(1, Math.round(words / 230)),
  }
}

export function insertCoverPage(ed: Editor, t: (k: string) => string, dateStr: string) {
  ed.chain().focus().insertContentAt(0, [
    { type: 'paragraph', attrs: { spaceBefore: 160 } },
    { type: 'paragraph', attrs: { styleName: 'title', textAlign: 'center' }, content: [{ type: 'text', text: t('cover.title') }] },
    { type: 'paragraph', attrs: { styleName: 'subtitle', textAlign: 'center' }, content: [{ type: 'text', text: t('cover.subtitle') }] },
    { type: 'paragraph', attrs: { spaceBefore: 200, textAlign: 'center' }, content: [{ type: 'text', text: t('cover.author') }] },
    { type: 'paragraph', attrs: { textAlign: 'center' }, content: [{ type: 'text', text: dateStr }] },
    { type: 'pageBreak' },
  ]).run()
}

export function hasRtl(s: string) { return /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s) }
export function firstStrongRtl(s: string) {
  const m = s.match(/[A-Za-zÀ-ɏ֐-ࣿיִ-﷿ﹰ-﻿]/)
  return !!m && hasRtl(m[0])
}
