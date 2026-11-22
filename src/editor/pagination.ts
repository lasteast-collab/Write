import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { EditorView } from '@tiptap/pm/view'

/**
 * Pagination engine.
 *
 * The document is one continuous ProseMirror flow laid over a stack of page
 * backgrounds. After each change we measure every top-level block, simulate
 * filling pages of `contentHeight` px, and insert spacer widgets in front of
 * the blocks that must start on a new page. Spacers are decorations, so the
 * document model is never touched by layout. Block heights do not depend on
 * spacers, so the computation converges in a single pass.
 */
export interface Break { pos: number; height: number }
export interface LayoutInfo { pages: number; blockPages: { pos: number; page: number }[] }

export const paginationConfig = {
  enabled: true,
  contentHeight: 900,
  stride: 1150, // page height + gap between pages, in px
  onLayout: (_: LayoutInfo) => {},
}

export const paginationKey = new PluginKey<{ breaks: Break[]; deco: DecorationSet }>('lwPagination')

function makeSpacer(height: number) {
  const el = document.createElement('div')
  el.className = 'lw-page-spacer'
  el.contentEditable = 'false'
  el.style.height = height + 'px'
  return el
}

function buildDeco(doc: any, breaks: Break[]) {
  return DecorationSet.create(doc, breaks.map((b) =>
    Decoration.widget(b.pos, () => makeSpacer(b.height), { side: -1, ignoreSelection: true, key: `sp${b.pos}_${b.height}` })))
}

function measure(view: EditorView): { breaks: Break[]; info: LayoutInfo } {
  const { contentHeight: H, stride: S } = paginationConfig
  const old = paginationKey.getState(view.state)?.breaks || []
  const breaks: Break[] = []
  const blockPages: LayoutInfo['blockPages'] = []
  let page = 0
  let pageStart = 0 // natural (spacer-free) y of the current page's first block
  let forceNext = false
  let lastEnd = 0
  let oi = 0
  let spacerSum = 0
  view.state.doc.forEach((node, offset) => {
    while (oi < old.length && old[oi].pos <= offset) { spacerSum += old[oi].height; oi++ }
    const dom = view.nodeDOM(offset) as HTMLElement | null
    if (!dom || !(dom instanceof HTMLElement)) { blockPages.push({ pos: offset, page }); return }
    const nt = dom.offsetTop - spacerSum
    const h = dom.offsetHeight
    const rel = nt - pageStart
    if (blockPages.length > 0 && (forceNext || rel + h > H) && rel > 0) {
      const jump = Math.floor(rel / S) + 1
      const height = Math.max(0, Math.round(jump * S - rel))
      breaks.push({ pos: offset, height })
      page += jump
      pageStart = nt
    }
    forceNext = node.type.name === 'pageBreak'
    blockPages.push({ pos: offset, page })
    lastEnd = nt + h - pageStart
  })
  const pages = page + Math.max(1, Math.ceil(Math.max(1, lastEnd) / S))
  return { breaks, info: { pages, blockPages } }
}

export const Pagination = Extension.create({
  name: 'lwPagination',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: paginationKey,
        state: {
          init: (_, state) => ({ breaks: [] as Break[], deco: DecorationSet.create(state.doc, []) }),
          apply(tr, value): { breaks: Break[]; deco: DecorationSet } {
            const meta = tr.getMeta(paginationKey) as Break[] | undefined
            if (meta) return { breaks: meta, deco: buildDeco(tr.doc, meta) }
            if (!tr.docChanged) return value
            // Keep spacers roughly in place until the next measurement.
            const breaks = value.breaks
              .map((b) => ({ ...b, pos: tr.mapping.map(b.pos, -1) }))
              .filter((b) => b.pos > 0 && b.pos < tr.doc.content.size && tr.doc.resolve(b.pos).depth === 0)
            return { breaks, deco: buildDeco(tr.doc, breaks) }
          },
        },
        props: { decorations: (state) => paginationKey.getState(state)?.deco },
        view: (view) => {
          let raf = 0
          let lastInfo = ''
          const run = () => {
            raf = 0
            if (!view.dom.isConnected) return
            if (!paginationConfig.enabled) {
              const cur = paginationKey.getState(view.state)?.breaks || []
              if (cur.length) view.dispatch(view.state.tr.setMeta(paginationKey, []).setMeta('addToHistory', false))
              const info = { pages: 1, blockPages: [] }
              paginationConfig.onLayout(info)
              return
            }
            const { breaks, info } = measure(view)
            const cur = paginationKey.getState(view.state)?.breaks || []
            const same = cur.length === breaks.length && cur.every((b, i) => b.pos === breaks[i].pos && b.height === breaks[i].height)
            if (!same) view.dispatch(view.state.tr.setMeta(paginationKey, breaks).setMeta('addToHistory', false))
            const key = info.pages + ':' + info.blockPages.map((b) => b.page).join(',')
            if (key !== lastInfo) { lastInfo = key; paginationConfig.onLayout(info) }
          }
          const schedule = () => { if (!raf) raf = requestAnimationFrame(run) }
          const ro = new ResizeObserver(schedule)
          ro.observe(view.dom)
          ;(view.dom as any).__lwRepaginate = schedule
          schedule()
          return {
            update: (_v, prev) => { if (prev.doc !== view.state.doc || !paginationKey.getState(view.state)?.breaks) schedule() },
            destroy: () => { ro.disconnect(); if (raf) cancelAnimationFrame(raf) },
          }
        },
      }),
    ]
  },
})

export function repaginate(view?: EditorView | null) {
  const fn = (view?.dom as any)?.__lwRepaginate
  if (fn) fn()
}
