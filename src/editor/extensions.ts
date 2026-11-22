import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { TextStyleKit } from '@tiptap/extension-text-style'
import TextAlign from '@tiptap/extension-text-align'
import Highlight from '@tiptap/extension-highlight'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Table, TableRow, TableHeader, TableCell, TableView } from '@tiptap/extension-table'
import Image from '@tiptap/extension-image'
import { Placeholder, CharacterCount } from '@tiptap/extensions'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'
import { Pagination } from './pagination'
import { Search } from './search'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    lwPara: {
      setParagraphAttr: (attr: string, value: any) => ReturnType
      changeIndent: (delta: number) => ReturnType
    }
    lwDoubleUnderline: { toggleDoubleUnderline: () => ReturnType }
    lwPageBreak: { setPageBreak: () => ReturnType }
    lwToc: { insertToc: (items: TocItem[]) => ReturnType }
  }
}

export interface TocItem { text: string; level: number; page: number; index: number }

const PARA_TYPES = ['paragraph', 'heading']

/** Paragraph-level formatting: direction, indent, spacing, line height, shading, named style. */
export const ParagraphFormat = Extension.create({
  name: 'lwPara',
  addGlobalAttributes() {
    return [
      {
        types: PARA_TYPES,
        attributes: {
          dir: {
            default: null,
            parseHTML: (el) => { const d = el.getAttribute('dir'); return d === 'rtl' || d === 'ltr' ? d : null },
            // Explicit direction only. Paragraphs without one are resolved by the BidiAuto plugin
            // (first strong character), and neutral/empty ones inherit the document direction.
            renderHTML: (a) => (a.dir ? { dir: a.dir } : {}),
          },
          indent: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-indent')) || 0,
            renderHTML: (a) => (a.indent ? { 'data-indent': a.indent, style: `margin-inline-start:${a.indent * 1.27}cm` } : {}),
          },
          indentEnd: {
            default: 0,
            parseHTML: (el) => Number(el.getAttribute('data-indent-end')) || 0,
            renderHTML: (a) => (a.indentEnd ? { 'data-indent-end': a.indentEnd, style: `margin-inline-end:${a.indentEnd}cm` } : {}),
          },
          lineHeight: {
            default: null,
            parseHTML: (el) => el.style.lineHeight || null,
            renderHTML: (a) => (a.lineHeight ? { style: `line-height:${a.lineHeight}` } : {}),
          },
          spaceBefore: {
            default: null,
            keepOnSplit: false,
            parseHTML: (el) => (el.getAttribute('data-sb') ? Number(el.getAttribute('data-sb')) : null),
            renderHTML: (a) => (a.spaceBefore != null ? { 'data-sb': a.spaceBefore, style: `padding-top:${a.spaceBefore}pt` } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => (el.getAttribute('data-sa') ? Number(el.getAttribute('data-sa')) : null),
            renderHTML: (a) => (a.spaceAfter != null ? { 'data-sa': a.spaceAfter, style: `margin-bottom:${a.spaceAfter}pt` } : {}),
          },
          shading: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-shading'),
            renderHTML: (a) => (a.shading ? { 'data-shading': a.shading, style: `background-color:${a.shading}` } : {}),
          },
          border: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-border'),
            renderHTML: (a) => (a.border ? { 'data-border': a.border, class: `lw-border-${a.border}` } : {}),
          },
          styleName: {
            default: null,
            keepOnSplit: false, // like Word: Title/Subtitle are followed by Normal
            parseHTML: (el) => el.getAttribute('data-style'),
            renderHTML: (a) => (a.styleName ? { 'data-style': a.styleName, class: `lw-s-${a.styleName}` } : {}),
          },
        },
      },
      {
        types: ['blockquote'],
        attributes: {
          styleName: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-style'),
            renderHTML: (a) => (a.styleName ? { 'data-style': a.styleName, class: `lw-s-${a.styleName}` } : {}),
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setParagraphAttr: (attr, value) => ({ tr, state, dispatch }) => {
        const { from, to } = state.selection
        let changed = false
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (PARA_TYPES.includes(node.type.name)) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, [attr]: value })
            changed = true
          }
        })
        if (changed && dispatch) dispatch(tr)
        return changed
      },
      changeIndent: (delta) => ({ editor, chain, tr, state, dispatch }) => {
        if (editor.isActive('listItem')) {
          return delta > 0 ? chain().sinkListItem('listItem').run() : chain().liftListItem('listItem').run()
        }
        const { from, to } = state.selection
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (PARA_TYPES.includes(node.type.name)) {
            const v = Math.max(0, Math.min(12, (node.attrs.indent || 0) + delta))
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: v })
          }
        })
        if (dispatch) dispatch(tr)
        return true
      },
    }
  },
})

/** Unicode first-strong-character rule (UAX #9 P2/P3) for paragraphs with no explicit direction. */
export function strongDir(text: string): 'ltr' | 'rtl' | null {
  const m = text.match(/[A-Za-z\u00C0-\u02AF\u0370-\u058F\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u0900-\u1FFF\u3040-\u9FFF]/)
  if (!m) return null
  return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(m[0]) ? 'rtl' : 'ltr'
}
const bidiKey = new PluginKey<DecorationSet>('lwBidi')
function bidiDecos(doc: PMNode) {
  const decos: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      if (!node.attrs.dir) {
        const d = strongDir(node.textContent)
        if (d) decos.push(Decoration.node(pos, pos + node.nodeSize, { dir: d }))
      }
      return false
    }
    return true
  })
  return DecorationSet.create(doc, decos)
}
export const BidiAuto = Extension.create({
  name: 'lwBidi',
  addProseMirrorPlugins() {
    return [new Plugin<DecorationSet>({
      key: bidiKey,
      state: {
        init: (_, s) => bidiDecos(s.doc),
        apply: (tr, old) => (tr.docChanged ? bidiDecos(tr.doc) : old),
      },
      props: { decorations: (s) => bidiKey.getState(s) },
    })]
  },
})

export const DoubleUnderline = Mark.create({
  name: 'doubleUnderline',
  parseHTML() {
    return [{ tag: 'u.lw-dbl' }, { style: 'text-decoration-style', getAttrs: (v) => (v === 'double' ? {} : false) }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['u', mergeAttributes(HTMLAttributes, { class: 'lw-dbl' }), 0]
  },
  addCommands() {
    return {
      toggleDoubleUnderline: () => ({ chain, editor }) => {
        const c = chain()
        if (editor.isActive('underline')) c.unsetUnderline()
        return c.toggleMark(this.name).run()
      },
    }
  },
  addKeyboardShortcuts() {
    return { 'Mod-Shift-d': () => this.editor.commands.toggleDoubleUnderline() }
  },
})

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-type="page-break"]' }, { tag: 'hr.page-break' }, {
      tag: 'p', getAttrs: (el) => ((el as HTMLElement).style.pageBreakBefore === 'always' || (el as HTMLElement).style.breakBefore === 'page' ? {} : false), priority: 60,
    }]
  },
  renderHTML() {
    return ['div', { 'data-type': 'page-break', class: 'lw-page-break', contenteditable: 'false' }]
  },
  addCommands() {
    return {
      setPageBreak: () => ({ chain }) =>
        chain().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }]).run(),
    }
  },
  addKeyboardShortcuts() {
    return { 'Mod-Enter': () => this.editor.commands.setPageBreak() }
  },
})

/** Table of contents: a block whose entries are regenerated from the document's headings. */
export const TableOfContents = Node.create({
  name: 'toc',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      items: {
        default: [],
        parseHTML: (el) => { try { return JSON.parse(el.getAttribute('data-items') || '[]') } catch { return [] } },
        renderHTML: (a) => ({ 'data-items': JSON.stringify(a.items) }),
      },
      title: { default: 'Contents', parseHTML: (el) => el.getAttribute('data-title') || 'Contents', renderHTML: (a) => ({ 'data-title': a.title }) },
    }
  },
  parseHTML() { return [{ tag: 'div[data-type="toc"]' }] },
  renderHTML({ node, HTMLAttributes }) {
    const items = (node.attrs.items || []) as TocItem[]
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toc', class: 'lw-toc', contenteditable: 'false' }),
      ['div', { class: 'lw-toc-title' }, node.attrs.title],
      ...items.map((it) => ['div', { class: `lw-toc-item lw-toc-l${it.level}`, 'data-index': String(it.index) },
        ['span', { class: 'lw-toc-text' }, it.text], ['span', { class: 'lw-toc-dots' }], ['span', { class: 'lw-toc-page' }, String(it.page)]]),
    ]
  },
})

/** Images with width, alignment, wrapping, border and rotation, plus a drag handle for resizing. */
export const LWImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: { default: null, parseHTML: (el) => { const w = el.getAttribute('width') || (el as HTMLElement).style.width; return w ? parseInt(w) : null } },
      align: { default: 'center', parseHTML: (el) => el.getAttribute('data-align') || 'center' },
      wrap: { default: 'none', parseHTML: (el) => el.getAttribute('data-wrap') || 'none' },
      border: { default: false, parseHTML: (el) => el.getAttribute('data-border') === '1' },
      rotate: { default: 0, parseHTML: (el) => Number(el.getAttribute('data-rotate')) || 0 },
      opacity: { default: 1, parseHTML: (el) => Number(el.getAttribute('data-opacity')) || 1 },
    }
  },
  renderHTML({ node, HTMLAttributes }) {
    const a = node.attrs
    const style = imgStyle(a)
    return ['img', mergeAttributes(HTMLAttributes, {
      width: a.width || undefined, 'data-align': a.align, 'data-wrap': a.wrap, 'data-border': a.border ? '1' : '0',
      'data-rotate': a.rotate, 'data-opacity': a.opacity, style, class: 'lw-img',
    })]
  },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      let current = node
      const wrap = document.createElement('div')
      wrap.className = 'lw-img-wrap'
      const img = document.createElement('img')
      img.draggable = false
      const handle = document.createElement('span')
      handle.className = 'lw-img-handle'
      handle.contentEditable = 'false'
      wrap.append(img, handle)
      const apply = () => {
        const a = current.attrs
        img.src = a.src
        img.alt = a.alt || ''
        if (a.title) img.title = a.title
        img.setAttribute('style', imgStyle({ ...a, align: 'none', wrap: 'none' }))
        wrap.dataset.align = a.align
        wrap.dataset.wrap = a.wrap
      }
      apply()
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation()
        const startX = e.clientX
        const startW = img.getBoundingClientRect().width
        const scale = startW / (img.offsetWidth || startW) || 1
        const rtl = getComputedStyle(wrap).direction === 'rtl'
        const move = (ev: PointerEvent) => {
          const dx = (ev.clientX - startX) * (rtl ? -1 : 1)
          img.style.width = Math.max(24, (startW + dx) / scale) + 'px'
        }
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
          const pos = typeof getPos === 'function' ? getPos() : null
          if (pos == null) return
          const w = Math.round(img.offsetWidth)
          editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, width: w }))
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      })
      return {
        dom: wrap,
        update: (n) => { if (n.type !== current.type) return false; current = n; apply(); return true },
        selectNode: () => wrap.classList.add('selected'),
        deselectNode: () => wrap.classList.remove('selected'),
        stopEvent: (e) => e.target === handle,
        ignoreMutation: () => true,
      }
    }
  },
}).configure({ inline: false, allowBase64: true })

function imgStyle(a: any) {
  const s: string[] = []
  if (a.width) s.push(`width:${a.width}px`)
  s.push('max-width:100%', 'height:auto')
  if (a.border) s.push('border:1.5px solid #1f2937')
  if (a.rotate) s.push(`transform:rotate(${a.rotate}deg)`)
  if (a.opacity != null && a.opacity < 1) s.push(`opacity:${a.opacity}`)
  if (a.wrap === 'left') s.push('float:left', 'margin:0 12px 6px 0')
  else if (a.wrap === 'right') s.push('float:right', 'margin:0 0 6px 12px')
  else if (a.align === 'center') s.push('display:block', 'margin-left:auto', 'margin-right:auto')
  else if (a.align === 'right') s.push('display:block', 'margin-left:auto')
  else if (a.align === 'left') s.push('display:block', 'margin-right:auto')
  return s.join(';')
}

const CellAttrs = {
  backgroundColor: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute('data-bg') || el.style.backgroundColor || null,
    renderHTML: (a: any) => (a.backgroundColor ? { 'data-bg': a.backgroundColor, style: `background-color:${a.backgroundColor}` } : {}),
  },
  verticalAlign: {
    default: null,
    parseHTML: (el: HTMLElement) => el.style.verticalAlign || null,
    renderHTML: (a: any) => (a.verticalAlign ? { style: `vertical-align:${a.verticalAlign}` } : {}),
  },
}
class LWTableView extends TableView {
  constructor(node: any, cellMinWidth: number, view?: any) {
    super(node, cellMinWidth, view)
    this.table.classList.add(`lw-tbl-${node.attrs.tableStyle || 'grid'}`)
    this.table.setAttribute('data-style', node.attrs.tableStyle || 'grid')
  }
}
const LWTable = Table.extend({
  addOptions() { return { ...this.parent!(), View: LWTableView as any } },
  addAttributes() {
    return {
      ...this.parent?.(),
      tableStyle: {
        default: 'grid',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-style') || 'grid',
        renderHTML: (a: any) => ({ 'data-style': a.tableStyle, class: `lw-tbl-${a.tableStyle}` }),
      },
    }
  },
})
const LWTableCell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...CellAttrs } } })
const LWTableHeader = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...CellAttrs } } })

export function buildExtensions(placeholder: () => string) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      undoRedo: { depth: 1000, newGroupDelay: 400 },
      codeBlock: false,
      code: false,
    }),
    TextStyleKit.configure({ lineHeight: false }),
    TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['left', 'center', 'right', 'justify'] }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    LWTable.configure({ resizable: true, lastColumnResizable: true, allowTableNodeSelection: true }),
    TableRow,
    LWTableHeader,
    LWTableCell,
    LWImage,
    Placeholder.configure({ placeholder: () => placeholder(), showOnlyWhenEditable: true }),
    CharacterCount,
    ParagraphFormat,
    BidiAuto,
    DoubleUnderline,
    PageBreak,
    TableOfContents,
    Search,
    Pagination,
  ]
}
