import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer,
  PageBreak, PageNumber, PageOrientation, Paragraph, ShadingType, Tab, TabStopPosition, TabStopType, Table, TableCell, TableRow,
  TextRun, UnderlineType, VerticalAlign, WidthType,
} from 'docx'
import type { JSONContent } from '@tiptap/react'
import type { DocSettings } from '../state/types'
import { SPACING_PRESETS } from '../state/types'
import { fontNameFromCss } from '../state/fonts'
import { firstStrongRtl, hasRtl } from '../editor/commands'

const MM_TWIP = 56.6929
const PT_TWIP = 20

function hex(c?: string | null): string | undefined {
  if (!c) return undefined
  c = c.trim()
  if (c.startsWith('#')) {
    let h = c.slice(1)
    if (h.length === 3) h = h.split('').map((x) => x + x).join('')
    return h.slice(0, 6).toUpperCase()
  }
  const m = c.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/)
  if (m) return [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
  const named: Record<string, string> = { yellow: 'FFFF00', red: 'FF0000', blue: '0000FF', green: '00FF00', black: '000000', white: 'FFFFFF' }
  return named[c.toLowerCase()]
}

function halfPoints(size?: string | null): number | undefined {
  if (!size) return undefined
  const n = parseFloat(size)
  if (!n) return undefined
  if (size.endsWith('px')) return Math.round(n * 0.75 * 2)
  return Math.round(n * 2)
}

function alignOf(a?: string | null) {
  switch (a) {
    case 'center': return AlignmentType.CENTER
    case 'right': return AlignmentType.RIGHT
    case 'justify': return AlignmentType.JUSTIFIED
    case 'left': return AlignmentType.LEFT
    default: return undefined
  }
}

const RTL_CH = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/
const LTR_CH = /[A-Za-z\u00C0-\u02AF\u0370-\u052F\u0900-\u1FFF\u3040-\u9FFF]/
/** Group characters into runs by strong direction; neutrals (spaces, punctuation, digits) join the preceding run. */
export function scriptSegments(text: string): { text: string; rtl: boolean }[] {
  const out: { text: string; rtl: boolean }[] = []
  let cur: { text: string; rtl: boolean } | null = null
  let pending = ''
  for (const ch of text) {
    const cls = RTL_CH.test(ch) ? 'r' : LTR_CH.test(ch) ? 'l' : 'n'
    if (cls === 'n') { if (cur) cur.text += ch; else pending += ch; continue }
    const rtl = cls === 'r'
    if (!cur || cur.rtl !== rtl) {
      // trailing spaces belong between runs; keep them on the previous run
      cur = { text: pending + ch, rtl }; pending = ''
      out.push(cur)
    } else cur.text += ch
  }
  if (pending) out.push({ text: pending, rtl: false })
  return out.length ? out : [{ text, rtl: false }]
}

const textOf = (n: JSONContent): string => (n.text || '') + (n.content || []).map(textOf).join('')

async function imageInfo(src: string): Promise<{ data: Uint8Array; type: 'png' | 'jpg' | 'gif' | 'bmp'; w: number; h: number } | null> {
  const m = src.match(/^data:image\/(png|jpe?g|gif|bmp|webp|svg\+xml);base64,(.*)$/)
  if (!m) return null
  let type = m[1].replace('jpeg', 'jpg') as any
  let b64 = m[2]
  const img = new Image()
  img.src = src
  await img.decode().catch(() => {})
  const w = img.naturalWidth || 300, h = img.naturalHeight || 200
  if (type === 'webp' || type === 'svg+xml') { // re-encode to PNG for Word
    const c = document.createElement('canvas'); c.width = w; c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0)
    b64 = c.toDataURL('image/png').split(',')[1]; type = 'png'
  }
  const bin = atob(b64)
  const data = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i)
  return { data, type, w, h }
}

interface Ctx { s: DocSettings; contentWidthPx: number; listInstance: number; title: string }

function runs(nodes: JSONContent[] | undefined, extra: Record<string, any> = {}): any[] {
  const out: any[] = []
  for (const n of nodes || []) {
    if (n.type === 'hardBreak') { out.push(new TextRun({ break: 1 })); continue }
    if (n.type !== 'text') continue
    const o: any = { text: n.text || '', ...extra }
    let link: string | null = null
    for (const m of n.marks || []) {
      const a = m.attrs || {}
      switch (m.type) {
        case 'bold': o.bold = true; break
        case 'italic': o.italics = true; break
        case 'underline': o.underline = { type: UnderlineType.SINGLE }; break
        case 'doubleUnderline': o.underline = { type: UnderlineType.DOUBLE }; break
        case 'strike': o.strike = true; break
        case 'subscript': o.subScript = true; break
        case 'superscript': o.superScript = true; break
        case 'highlight': o.shading = { type: ShadingType.CLEAR, fill: hex(a.color) || 'FFF59D', color: 'auto' }; break
        case 'link': link = a.href; break
        case 'textStyle':
          if (a.color) o.color = hex(a.color)
          if (a.fontFamily) o.font = fontNameFromCss(a.fontFamily)
          if (a.fontSize) o.size = halfPoints(a.fontSize)
          if (a.backgroundColor) o.shading = { type: ShadingType.CLEAR, fill: hex(a.backgroundColor), color: 'auto' }
          break
      }
    }
    // Split mixed-script text so only Hebrew/Arabic segments are marked right-to-left.
    const segs = scriptSegments(o.text)
    const made = segs.map((sg) => new TextRun({ ...o, text: sg.text, rightToLeft: sg.rtl || undefined, ...(link ? { style: 'Hyperlink' } : {}) }))
    if (link) out.push(new ExternalHyperlink({ link, children: made }))
    else out.push(...made)
  }
  return out
}

function paraOpts(n: JSONContent, c: Ctx): any {
  const a = n.attrs || {}
  const text = textOf(n)
  const rtl = a.dir === 'rtl' || (!a.dir && (text ? firstStrongRtl(text) : c.s.defaultDir === 'rtl')) || (!a.dir && !/[A-Za-z֐-ࣿ]/.test(text) && c.s.defaultDir === 'rtl')
  const o: any = { alignment: alignOf(a.textAlign), bidirectional: rtl || undefined }
  const indent: any = {}
  if (a.indent) indent.start = Math.round(a.indent * 12.7 * MM_TWIP)
  if (a.indentEnd) indent.end = Math.round(a.indentEnd * 10 * MM_TWIP)
  if (Object.keys(indent).length) o.indent = indent
  const spacing: any = {}
  if (a.spaceBefore != null) spacing.before = a.spaceBefore * PT_TWIP
  if (a.spaceAfter != null) spacing.after = a.spaceAfter * PT_TWIP
  if (a.lineHeight) spacing.line = Math.round(parseFloat(a.lineHeight) * 240)
  if (Object.keys(spacing).length) o.spacing = spacing
  if (a.shading) o.shading = { type: ShadingType.CLEAR, fill: hex(a.shading), color: 'auto' }
  const line = { style: BorderStyle.SINGLE, size: 6, color: '6B7280', space: 4 }
  if (a.border === 'box') o.border = { top: line, bottom: line, left: line, right: line }
  else if (a.border === 'bottom') o.border = { bottom: line }
  else if (a.border === 'top') o.border = { top: line }
  else if (a.border === 'left') o.border = { [rtl ? 'right' : 'left']: { ...line, size: 18, color: hex(c.s.headingColor) } }
  if (a.styleName === 'title') o.heading = HeadingLevel.TITLE
  else if (a.styleName === 'subtitle') o.style = 'Subtitle'
  else if (a.styleName === 'nospacing') o.style = 'NoSpacing'
  return o
}

async function blocks(nodes: JSONContent[] | undefined, c: Ctx, list?: { ref: string; level: number; instance: number }): Promise<any[]> {
  const out: any[] = []
  for (const n of nodes || []) {
    const a = n.attrs || {}
    switch (n.type) {
      case 'paragraph': {
        const o = paraOpts(n, c)
        if (list) o.numbering = { reference: list.ref, level: list.level, instance: list.instance }
        out.push(new Paragraph({ ...o, children: runs(n.content) }))
        break
      }
      case 'heading': {
        const lv = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6][(a.level || 1) - 1]
        out.push(new Paragraph({ ...paraOpts(n, c), heading: lv, children: runs(n.content) }))
        break
      }
      case 'bulletList':
      case 'orderedList': {
        const ref = n.type === 'bulletList' ? 'lw-bullet' : 'lw-number'
        const instance = list && list.ref === ref ? list.instance : ++c.listInstance
        const level = list ? list.level + 1 : 0
        for (const li of n.content || []) {
          for (const child of li.content || []) {
            if (child.type === 'bulletList' || child.type === 'orderedList') out.push(...await blocks([child], c, { ref, level, instance }))
            else out.push(...await blocks([child], c, { ref, level, instance }))
          }
        }
        break
      }
      case 'blockquote': {
        const intense = a.styleName === 'intense'
        for (const p of n.content || []) {
          if (p.type === 'paragraph' || p.type === 'heading') {
            out.push(new Paragraph({ ...paraOpts(p, c), style: intense ? 'IntenseQuote' : 'Quote', children: runs(p.content) }))
          } else out.push(...await blocks([p], c))
        }
        break
      }
      case 'horizontalRule':
        out.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '9CA3AF', space: 1 } }, children: [] }))
        break
      case 'pageBreak':
        out.push(new Paragraph({ children: [new PageBreak()] }))
        break
      case 'image': {
        const info = await imageInfo(a.src)
        if (!info) break
        const w = Math.min(a.width || info.w, c.contentWidthPx)
        const h = Math.round((w * info.h) / info.w)
        out.push(new Paragraph({
          alignment: alignOf(a.wrap === 'left' ? 'left' : a.wrap === 'right' ? 'right' : a.align),
          children: [new ImageRun({ type: info.type, data: info.data, transformation: { width: w, height: h, rotation: a.rotate || undefined }, altText: a.alt ? { name: a.alt, description: a.alt, title: a.alt } : undefined } as any)],
        }))
        break
      }
      case 'toc': {
        out.push(new Paragraph({ style: 'TOCHeading', children: [new TextRun(a.title || 'Contents')] }))
        for (const it of a.items || []) {
          out.push(new Paragraph({
            indent: { start: (it.level - 1) * 360 },
            bidirectional: firstStrongRtl(it.text) || undefined,
            tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX, leader: 'dot' as any }],
            children: [new TextRun({ text: it.text, rightToLeft: hasRtl(it.text) || undefined }), new TextRun({ children: [new Tab(), String(it.page)] })],
          }))
        }
        break
      }
      case 'table': {
        const rows: TableRow[] = []
        const style = a.tableStyle || 'grid'
        for (const r of n.content || []) {
          const isHead = (r.content || []).every((cell) => cell.type === 'tableHeader')
          const cells: TableCell[] = []
          for (const cell of r.content || []) {
            const ca = cell.attrs || {}
            let fill = hex(ca.backgroundColor)
            if (!fill && cell.type === 'tableHeader') fill = style === 'blue' ? '1D4FA3' : style === 'plain' || style === 'minimal' ? undefined : 'EEF2F9'
            const kids = await blocks(cell.content, c)
            cells.push(new TableCell({
              children: kids.length ? kids : [new Paragraph('')],
              columnSpan: ca.colspan > 1 ? ca.colspan : undefined,
              rowSpan: ca.rowspan > 1 ? ca.rowspan : undefined,
              shading: fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined,
              verticalAlign: ca.verticalAlign === 'middle' ? VerticalAlign.CENTER : ca.verticalAlign === 'bottom' ? VerticalAlign.BOTTOM : undefined,
            }))
          }
          rows.push(new TableRow({ children: cells, tableHeader: isHead || undefined }))
        }
        const b = style === 'plain' ? { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } : { style: BorderStyle.SINGLE, size: 4, color: '9CA3AF' }
        out.push(new Table({
          rows, width: { size: 100, type: WidthType.PERCENTAGE },
          visuallyRightToLeft: c.s.defaultDir === 'rtl' || undefined,
          borders: { top: b, bottom: b, left: style === 'minimal' ? { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } : b, right: style === 'minimal' ? { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } : b, insideHorizontal: b, insideVertical: style === 'minimal' ? { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } : b },
        }))
        out.push(new Paragraph({ children: [] }))
        break
      }
      default:
        if (n.content) out.push(...await blocks(n.content, c))
    }
  }
  return out
}

function hfParagraph(text: string, align: string, pnHere: boolean, s: DocSettings, title: string, words: { page: string; of: string }) {
  const children: any[] = []
  const parts = (text || '').split(/(\{PAGE\}|\{PAGES\}|\{TITLE\}|\{DATE\})/)
  for (const p of parts) {
    if (!p) continue
    if (p === '{PAGE}') children.push(new TextRun({ children: [PageNumber.CURRENT] }))
    else if (p === '{PAGES}') children.push(new TextRun({ children: [PageNumber.TOTAL_PAGES] }))
    else if (p === '{TITLE}') children.push(new TextRun({ text: title, rightToLeft: hasRtl(title) || undefined }))
    else if (p === '{DATE}') children.push(new TextRun(new Date().toLocaleDateString()))
    else children.push(new TextRun({ text: p, rightToLeft: hasRtl(p) || undefined }))
  }
  if (pnHere) {
    if (children.length) children.push(new TextRun('   '))
    const f = s.pageNumbers.format
    if (f === 'page-n') children.push(new TextRun(words.page + ' '), new TextRun({ children: [PageNumber.CURRENT] }))
    else if (f === 'n-of-N') children.push(new TextRun({ children: [PageNumber.CURRENT] }), new TextRun(` ${words.of} `), new TextRun({ children: [PageNumber.TOTAL_PAGES] }))
    else children.push(new TextRun({ children: [PageNumber.CURRENT] }))
  }
  return new Paragraph({ alignment: alignOf(align), bidirectional: s.defaultDir === 'rtl' || undefined, children })
}

export async function exportDocx(content: JSONContent, s: DocSettings, title: string, words: { page: string; of: string }): Promise<Blob> {
  const land = s.orientation === 'landscape'
  const wmm = land ? s.height : s.width, hmm = land ? s.width : s.height
  const contentWidthPx = ((wmm - s.margins.left - s.margins.right) * 96) / 25.4
  const c: Ctx = { s, contentWidthPx, listInstance: 0, title }
  const children = await blocks(content.content, c)
  const sp = SPACING_PRESETS[s.spacingPreset] || SPACING_PRESETS.default
  const body = s.bodyFont, head = s.headingFont, hc = hex(s.headingColor)
  const sz = Math.round(s.fontSize * 2)

  const hasHeader = !!s.header.text || s.pageNumbers.position === 'header'
  const hasFooter = !!s.footer.text || s.pageNumbers.position === 'footer'
  const header = hasHeader ? new Header({ children: [hfParagraph(s.header.text, s.pageNumbers.position === 'header' && !s.header.text ? s.pageNumbers.align : s.header.align, s.pageNumbers.position === 'header', s, title, words)] }) : undefined
  const footer = hasFooter ? new Footer({ children: [hfParagraph(s.footer.text, s.pageNumbers.position === 'footer' && !s.footer.text ? s.pageNumbers.align : s.footer.align, s.pageNumbers.position === 'footer', s, title, words)] }) : undefined
  const emptyH = new Header({ children: [new Paragraph('')] })
  const emptyF = new Footer({ children: [new Paragraph('')] })

  const pbStyle = s.pageBorder === 'double' ? BorderStyle.DOUBLE : BorderStyle.SINGLE
  const pbSize = s.pageBorder === 'thick' ? 24 : 6
  const pb = s.pageBorder !== 'none' ? { style: pbStyle, size: pbSize, color: '374151', space: 24 } : undefined

  const lvl = (fmt: any, texts: string[]) => texts.map((t, i) => ({
    level: i, format: fmt[i % fmt.length], text: t, alignment: AlignmentType.START,
    style: { paragraph: { indent: { start: 720 + i * 360, hanging: 360 } } },
  }))

  const doc = new Document({
    title,
    creator: 'Lasteast Write',
    background: s.pageColor && s.pageColor.toLowerCase() !== '#ffffff' ? { color: hex(s.pageColor)! } : undefined,
    features: { updateFields: false },
    numbering: {
      config: [
        { reference: 'lw-bullet', levels: lvl([LevelFormat.BULLET], ['•', '◦', '▪', '•', '◦', '▪', '•', '◦', '▪']) },
        { reference: 'lw-number', levels: lvl([LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN], ['%1.', '%2.', '%3.', '%4.', '%5.', '%6.', '%7.', '%8.', '%9.']) },
      ],
    },
    styles: {
      default: {
        document: { run: { font: body, size: sz }, paragraph: { spacing: { after: Math.round(sp.after * PT_TWIP), line: Math.round(sp.line * 240) } } },
        heading1: { run: { font: head, size: Math.round(sz * 1.75), color: hc }, paragraph: { spacing: { before: 240, after: 120 } } },
        heading2: { run: { font: head, size: Math.round(sz * 1.4), color: hc }, paragraph: { spacing: { before: 180, after: 100 } } },
        heading3: { run: { font: head, size: Math.round(sz * 1.2), color: hc }, paragraph: { spacing: { before: 120, after: 80 } } },
        heading4: { run: { font: head, size: Math.round(sz * 1.08), color: hc, italics: true } },
        heading5: { run: { font: head, size: sz, color: hc } },
        heading6: { run: { font: head, size: sz, color: '4B5563', italics: true } },
        title: { run: { font: head, size: Math.round(sz * 2.6) } },
        hyperlink: { run: { color: '1D4ED8', underline: { type: UnderlineType.SINGLE } } },
      },
      paragraphStyles: [
        { id: 'Subtitle', name: 'Subtitle', basedOn: 'Normal', next: 'Normal', run: { size: Math.round(sz * 1.3), color: '4B5563' } },
        { id: 'NoSpacing', name: 'No Spacing', basedOn: 'Normal', paragraph: { spacing: { after: 0, line: 240 } } },
        { id: 'Quote', name: 'Quote', basedOn: 'Normal', run: { italics: true, color: '374151' }, paragraph: { indent: { start: 567, end: 567 } } },
        { id: 'IntenseQuote', name: 'Intense Quote', basedOn: 'Normal', run: { italics: true, color: hc }, paragraph: { alignment: AlignmentType.CENTER, indent: { start: 864, end: 864 }, border: { top: { style: BorderStyle.SINGLE, size: 6, color: hc!, space: 6 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: hc!, space: 6 } } } },
        { id: 'TOCHeading', name: 'TOC Heading', basedOn: 'Normal', run: { font: head, size: Math.round(sz * 1.4), color: hc }, paragraph: { spacing: { after: 120 } } },
      ],
    },
    sections: [{
      properties: {
        titlePage: s.differentFirstPage,
        page: {
          size: { width: Math.round(s.width * MM_TWIP), height: Math.round(s.height * MM_TWIP), orientation: land ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
          margin: { top: Math.round(s.margins.top * MM_TWIP), right: Math.round(s.margins.right * MM_TWIP), bottom: Math.round(s.margins.bottom * MM_TWIP), left: Math.round(s.margins.left * MM_TWIP), header: 567, footer: 567 },
          borders: pb ? { pageBorderTop: pb, pageBorderBottom: pb, pageBorderLeft: pb, pageBorderRight: pb } : undefined,
          textDirection: undefined,
        },
      },
      headers: header ? { default: header, first: s.differentFirstPage ? emptyH : undefined } : undefined,
      footers: footer ? { default: footer, first: s.differentFirstPage ? emptyF : undefined } : undefined,
      children: children.length ? children : [new Paragraph('')],
    }],
  })
  return Packer.toBlob(doc)
}
