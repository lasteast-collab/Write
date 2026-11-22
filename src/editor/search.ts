import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node as PMNode } from '@tiptap/pm/model'

export interface SearchOpts { query: string; caseSensitive: boolean; wholeWord: boolean; regex: boolean }
export interface SearchState extends SearchOpts { results: { from: number; to: number }[]; current: number; deco: DecorationSet }

export const searchKey = new PluginKey<SearchState>('lwSearch')

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    lwSearch: {
      setSearch: (o: Partial<SearchOpts>) => ReturnType
      findNext: () => ReturnType
      findPrev: () => ReturnType
      replaceCurrent: (text: string) => ReturnType
      replaceAll: (text: string) => ReturnType
      clearSearch: () => ReturnType
    }
  }
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function buildRegex(o: SearchOpts): RegExp | null {
  if (!o.query) return null
  try {
    let src = o.regex ? o.query : escapeRe(o.query)
    // Unicode-aware word boundaries so whole-word search works for Hebrew and Arabic too.
    if (o.wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`
    return new RegExp(src, o.caseSensitive ? 'gu' : 'giu')
  } catch { return null }
}

/** Search across text blocks; matches never cross paragraph boundaries. */
export function findMatches(doc: PMNode, o: SearchOpts) {
  const re = buildRegex(o)
  const out: { from: number; to: number }[] = []
  if (!re) return out
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    let text = ''
    const map: number[] = []
    node.forEach((child, off) => {
      if (child.isText) { for (let i = 0; i < child.text!.length; i++) { map.push(pos + 1 + off + i) }; text += child.text }
      else { map.push(-1); text += '￼' }
    })
    re.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) {
      if (m[0].length === 0) { re.lastIndex++; continue }
      const a = map[m.index], b = map[m.index + m[0].length - 1]
      if (a >= 0 && b >= 0) out.push({ from: a, to: b + 1 })
    }
    return false
  })
  return out
}

function deco(doc: PMNode, results: SearchState['results'], current: number) {
  return DecorationSet.create(doc, results.map((r, i) =>
    Decoration.inline(r.from, r.to, { class: i === current ? 'lw-find lw-find-cur' : 'lw-find' })))
}

const empty: SearchOpts = { query: '', caseSensitive: false, wholeWord: false, regex: false }

export const Search = Extension.create({
  name: 'lwSearch',
  addProseMirrorPlugins() {
    return [new Plugin<SearchState>({
      key: searchKey,
      state: {
        init: (_, s) => ({ ...empty, results: [], current: -1, deco: DecorationSet.create(s.doc, []) }),
        apply(tr, v) {
          const meta = tr.getMeta(searchKey) as Partial<SearchState> | undefined
          if (!meta && !tr.docChanged) return v
          const o = { ...v, ...(meta || {}) }
          const results = o.query ? findMatches(tr.doc, o) : []
          let current = meta && 'current' in meta ? meta.current! : Math.min(v.current, results.length - 1)
          if (results.length && current < 0) current = 0
          return { ...o, results, current, deco: deco(tr.doc, results, current) }
        },
      },
      props: { decorations: (s) => searchKey.getState(s)?.deco },
    })]
  },
  addCommands() {
    const go = (dir: 1 | -1) => ({ state, dispatch, view }: any) => {
      const s = searchKey.getState(state)!
      if (!s.results.length) return false
      let idx: number
      if (s.current < 0) idx = 0
      else idx = (s.current + dir + s.results.length) % s.results.length
      const r = s.results[idx]
      if (dispatch) {
        dispatch(state.tr.setMeta(searchKey, { current: idx }).setSelection(TextSelection.create(state.doc, r.from, r.to)).scrollIntoView())
        requestAnimationFrame(() => view.dom.querySelector('.lw-find-cur')?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
      }
      return true
    }
    return {
      setSearch: (o) => ({ state, dispatch }) => { if (dispatch) dispatch(state.tr.setMeta(searchKey, { ...o, current: -1 })); return true },
      findNext: () => go(1),
      findPrev: () => go(-1),
      replaceCurrent: (text) => ({ state, dispatch, commands }) => {
        const s = searchKey.getState(state)!
        if (s.current < 0 || !s.results[s.current]) return commands.findNext()
        const r = s.results[s.current]
        if (dispatch) {
          const marks = state.doc.resolve(r.from).marksAcross(state.doc.resolve(r.to)) || []
          const tr = text ? state.tr.replaceWith(r.from, r.to, state.schema.text(text, marks)) : state.tr.delete(r.from, r.to)
          dispatch(tr.setMeta(searchKey, { current: s.current }))
        }
        return true
      },
      replaceAll: (text) => ({ state, dispatch }) => {
        const s = searchKey.getState(state)!
        if (!s.results.length) return false
        if (dispatch) {
          const tr = state.tr
          for (let i = s.results.length - 1; i >= 0; i--) {
            const r = s.results[i]
            const marks = state.doc.resolve(r.from).marksAcross(state.doc.resolve(r.to)) || []
            if (text) tr.replaceWith(r.from, r.to, state.schema.text(text, marks)); else tr.delete(r.from, r.to)
          }
          dispatch(tr)
        }
        return true
      },
      clearSearch: () => ({ state, dispatch }) => { if (dispatch) dispatch(state.tr.setMeta(searchKey, { ...empty, current: -1 })); return true },
    }
  },
})
