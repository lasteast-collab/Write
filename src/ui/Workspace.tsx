import { useEffect, useRef } from 'react'
import { EditorContent } from '@tiptap/react'
import type { Editor } from '@tiptap/react'
import { useApp } from '../state/store'
import { fitZoom } from '../actions'
import { mmToPx, pageDims, pxToMm } from '../state/types'
import type { Align, DocSettings } from '../state/types'
import { paginationConfig, repaginate } from '../editor/pagination'
import { useT } from '../i18n'

const GAP = 28

function fieldText(text: string, page: number, pages: number, title: string) {
  return text.replace(/\{PAGE\}/g, String(page)).replace(/\{PAGES\}/g, String(pages)).replace(/\{TITLE\}/g, title).replace(/\{DATE\}/g, new Date().toLocaleDateString())
}

function HFArea({ kind, s, page, pages, title, words }: { kind: 'header' | 'footer'; s: DocSettings; page: number; pages: number; title: string; words: { page: string; of: string } }) {
  const hf = s[kind]
  const slots: Record<Align, string[]> = { left: [], center: [], right: [] }
  if (hf.text) slots[hf.align].push(fieldText(hf.text, page, pages, title))
  if (s.pageNumbers.position === kind) {
    const f = s.pageNumbers.format
    slots[s.pageNumbers.align].push(f === 'page-n' ? `${words.page} ${page}` : f === 'n-of-N' ? `${page} ${words.of} ${pages}` : String(page))
  }
  if (!slots.left.length && !slots.center.length && !slots.right.length) return null
  return (
    <div className={`lw-hf ${kind}`} dir="ltr">
      {(['left', 'center', 'right'] as Align[]).map((a) => <span key={a} className={`slot ${a}`} dir="auto">{slots[a].join('   ')}</span>)}
    </div>
  )
}

export function Workspace({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const s = app.settings
  const { w, h } = pageDims(s)
  const mt = mmToPx(s.margins.top), mb = mmToPx(s.margins.bottom), ml = mmToPx(s.margins.left), mr = mmToPx(s.margins.right)
  const gap = app.printing ? 0 : GAP
  const S = h + gap
  const paged = app.view === 'print'
  const z = app.printing ? 1 : app.zoom
  const pages = paged ? app.pageCount : 1
  const totalH = pages * S - gap
  const canvas = useRef<HTMLDivElement>(null)
  const words = { page: t('pn.pageWord'), of: t('pn.ofWord') }
  const title = app.title || t('doc.untitled')

  // Keep the pagination engine in sync with page geometry and view mode.
  useEffect(() => {
    paginationConfig.enabled = paged
    paginationConfig.contentHeight = h - mt - mb
    paginationConfig.stride = S
    repaginate(editor.view)
  }, [paged, h, mt, mb, S, editor])

  useEffect(() => { editor.setEditable(app.view !== 'read') }, [app.view, editor])

  // Keep "Page Width" / "One Page" zoom fitted when the view, paper or orientation changes.
  useEffect(() => {
    const m = useApp.getState().zoomMode
    if (paged && m !== 'custom') requestAnimationFrame(() => fitZoom(m))
  }, [paged, w, h, app.showNav, app.showAI])

  // Track which page is in view for the status bar.
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const onScroll = () => {
      if (!paged) { if (app.currentPage !== 1) useApp.getState().set({ currentPage: 1 }); return }
      const box = el.querySelector('.lw-zoom-box') as HTMLElement | null
      const y = el.scrollTop + el.clientHeight / 3 - (box?.offsetTop || 0)
      const p = Math.min(useApp.getState().pageCount, Math.max(1, Math.floor(y / (S * z)) + 1))
      if (p !== useApp.getState().currentPage) useApp.getState().set({ currentPage: p })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => el.removeEventListener('scroll', onScroll)
  }, [paged, S, z, app.currentPage])

  const border = s.pageBorder === 'none' ? undefined : s.pageBorder === 'double' ? '3px double #374151' : s.pageBorder === 'thick' ? '3px solid #374151' : '1px solid #374151'

  return (
    <div className={`lw-canvas view-${app.view} ${app.printing ? 'printing' : ''}`} ref={canvas}
      onMouseDown={(e) => { if (e.target === e.currentTarget && app.view !== 'read') editor.commands.focus('end') }}>
      {paged && app.showRuler && !app.printing && <Ruler w={w} z={z} ml={ml} mr={mr} />}
      <div className="lw-zoom-box" style={paged ? { width: w * z, height: totalH * z } : undefined}>
        <div className="lw-stack" dir="ltr" style={paged ? { width: w, height: totalH, transform: z !== 1 ? `scale(${z})` : undefined } : { fontSize: app.view === 'read' ? '112%' : undefined }}>
          {paged && Array.from({ length: pages }, (_, k) => {
            const skip = s.differentFirstPage && k === 0
            return (
              <div key={k} className="lw-page" style={{ top: k * S, width: w, height: h, background: s.pageColor }} aria-hidden="true">
                {border && <div className="lw-page-border" style={{ border }} />}
                {s.watermark && <div className="lw-watermark"><span dir="auto">{s.watermark}</span></div>}
                {!skip && <div className="lw-hf-wrap top" style={{ top: Math.min(mmToPx(12.5), mt / 2), left: ml, right: mr }}><HFArea kind="header" s={s} page={k + 1} pages={pages} title={title} words={words} /></div>}
                {!skip && <div className="lw-hf-wrap bottom" style={{ bottom: Math.min(mmToPx(12.5), mb / 2), left: ml, right: mr }}><HFArea kind="footer" s={s} page={k + 1} pages={pages} title={title} words={words} /></div>}
                {app.showMarks && <div className="lw-margin-guide" style={{ top: mt, left: ml, right: mr, bottom: mb }} />}
              </div>
            )
          })}
          <div className={`lw-doc-host ${app.showMarks ? 'show-marks' : ''}`} style={paged ? { top: mt, left: ml, width: w - ml - mr } : undefined}>
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Ruler({ w, z, ml, mr }: { w: number; z: number; ml: number; mr: number }) {
  const app = useApp()
  const cm = 96 / 2.54
  const ticks: React.ReactNode[] = []
  for (let i = 0; i * cm / 4 <= w; i++) {
    const x = (i * cm) / 4
    const major = i % 4 === 0
    ticks.push(<span key={i} className={`tick ${major ? 'major' : i % 2 === 0 ? 'half' : ''}`} style={{ left: x * z }}>{major && i > 0 ? i / 4 : ''}</span>)
  }
  const drag = (side: 'left' | 'right') => (e: React.PointerEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const m0 = side === 'left' ? ml : mr
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / z
      const v = Math.max(0, Math.min(w / 2 - 40, side === 'left' ? m0 + dx : m0 - dx))
      const st = useApp.getState()
      st.setSettings({ margins: { ...st.settings.margins, [side]: Math.round(pxToMm(v) * 10) / 10 } })
    }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <div className="lw-ruler-wrap" aria-hidden="true">
      <div className="lw-ruler" style={{ width: w * z }} dir="ltr">
        <div className="lw-ruler-margin" style={{ left: 0, width: ml * z }} />
        <div className="lw-ruler-margin" style={{ right: 0, width: mr * z }} />
        {ticks}
        <span className="lw-ruler-handle" style={{ left: ml * z }} onPointerDown={drag('left')} title={`${(pxToMm(ml) / 10).toFixed(2)} cm`} />
        <span className="lw-ruler-handle" style={{ left: (w - mr) * z }} onPointerDown={drag('right')} title={`${(pxToMm(mr) / 10).toFixed(2)} cm`} />
      </div>
      {app.zoom && null}
    </div>
  )
}
