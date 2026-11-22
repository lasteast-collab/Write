import { useEffect, useMemo, useState } from 'react'
import type { Editor } from '@tiptap/react'
import {
  Save, Undo2, Redo2, Printer, FilePlus2, FolderOpen, Search, FileDown, Moon, Sun, Languages, Settings2, Check, BookOpen, FileText, Globe,
  Minus, Plus, X, ChevronDown, CloudCheck, CircleDot, Sparkles, Minimize2,
} from 'lucide-react'
import emblem from '../assets/emblem-64.png'
import { useApp, QAT_ALL } from '../state/store'
import type { QatItem } from '../state/store'
import type { Lang } from '../state/types'
import { useT, fmtNum } from '../i18n'
import { Dropdown, MenuItem, MenuSep, MenuHead, useEditorTick } from './controls'
import { saveToLibrary, printDocument, newDocument, pickFile, exportAs, setZoom } from '../actions'
import { collectHeadings, scrollToHeading, stats, pageOfPos, layout } from '../editor/commands'
import { searchKey } from '../editor/search'

export function TitleBar({ editor }: { editor: Editor | null }) {
  const t = useT()
  const app = useApp()
  const [editing, setEditing] = useState(false)
  const qatIcon: Record<QatItem, any> = { save: Save, undo: Undo2, redo: Redo2, print: Printer, new: FilePlus2, open: FolderOpen, find: Search, exportDocx: FileDown }
  const run = (q: QatItem) => {
    if (q === 'save') saveToLibrary()
    else if (q === 'undo') editor?.chain().focus().undo().run()
    else if (q === 'redo') editor?.chain().focus().redo().run()
    else if (q === 'print') printDocument()
    else if (q === 'new') newDocument()
    else if (q === 'open') pickFile()
    else if (q === 'find') app.openDialog('find', { replace: false })
    else if (q === 'exportDocx') exportAs('docx')
  }
  const title = app.title || t('doc.untitled')
  return (
    <header className="lw-titlebar">
      <img src={emblem} className="lw-tb-logo" alt="" />
      <div className="lw-qat" role="toolbar" aria-label={t('set.qat')}>
        {app.qat.map((q) => {
          const I = qatIcon[q]
          const dis = !editor || (q === 'undo' && !editor.can().undo()) || (q === 'redo' && !editor.can().redo())
          return <button type="button" key={q} className="lw-qbtn" title={t('qat.' + q)} aria-label={t('qat.' + q)} disabled={dis} onMouseDown={(e) => e.preventDefault()} onClick={() => run(q)}><I size={15} className={q === 'undo' || q === 'redo' ? 'flip-rtl' : ''} /></button>
        })}
        <Dropdown className="lw-qat-dd" tip={t('qat.customize')} width={240}>
          {() => (
            <>
              <MenuHead>{t('qat.customize')}</MenuHead>
              {QAT_ALL.map((q) => (
                <MenuItem key={q} icon={app.qat.includes(q) ? <Check size={14} /> : null} label={t('qat.' + q)}
                  onClick={() => app.set({ qat: app.qat.includes(q) ? app.qat.filter((x) => x !== q) : QAT_ALL.filter((x) => x === q || app.qat.includes(x)) })} />
              ))}
            </>
          )}
        </Dropdown>
      </div>
      <div className="lw-tb-center">
        {editing ? (
          <input className="lw-title-input" autoFocus defaultValue={app.title} placeholder={t('doc.untitled')} dir="auto"
            onBlur={(e) => { app.set({ title: e.target.value.trim(), dirty: true }); setEditing(false) }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur() }} />
        ) : (
          <button type="button" className="lw-doc-title" onClick={() => setEditing(true)} title={t('file.rename')}>
            <span dir="auto">{title}</span>
            <span className="lw-save-state">{app.dirty ? <><CircleDot size={11} /> {t('doc.unsaved')}</> : app.lastSaved ? <><CloudCheck size={12} /> {app.autosave ? t('doc.autosaved') : t('doc.saved')}</> : null}</span>
          </button>
        )}
        <span className="lw-app-name"> — {t('app.name')}</span>
      </div>
      <div className="lw-tb-right">
        <Dropdown icon={<Languages size={15} />} label={t('lang.' + app.lang)} showLabel tip={t('set.language')} width={170}>
          {(close) => (['en', 'he', 'ar'] as Lang[]).map((l) => <MenuItem key={l} active={app.lang === l} label={t('lang.' + l)} onClick={() => { app.set({ lang: l }); close() }} />)}
        </Dropdown>
        <button type="button" className="lw-qbtn" title={t('cmd.darkMode')} aria-label={t('cmd.darkMode')} onClick={() => app.set({ theme: app.theme === 'dark' ? 'light' : 'dark' })}>{app.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}</button>
        <button type="button" className="lw-qbtn" title={t('file.options')} aria-label={t('file.options')} onClick={() => app.openDialog('settings')}><Settings2 size={15} /></button>
      </div>
    </header>
  )
}

export function StatusBar({ editor }: { editor: Editor }) {
  useEditorTick(editor)
  const t = useT()
  const app = useApp()
  const st = useMemo(() => stats(editor), [editor.state.doc]) // eslint-disable-line react-hooks/exhaustive-deps
  const selWords = useMemo(() => {
    const { from, to, empty } = editor.state.selection
    if (empty) return 0
    return (editor.state.doc.textBetween(from, to, ' ', ' ').match(/[\p{L}\p{N}]+/gu) || []).length
  }, [editor.state.selection, editor.state.doc])
  const pct = Math.round(app.zoom * 100)
  return (
    <footer className="lw-status">
      <div className="lw-sb-left">
        <button type="button" className="lw-sb-item" onClick={() => app.openDialog('goto')}>{t('sb.page', { i: fmtNum(app.currentPage), n: fmtNum(app.pageCount) })}</button>
        <button type="button" className="lw-sb-item" onClick={() => app.openDialog('wordCount')}>{selWords ? t('wc.selection', { n: fmtNum(selWords) }) : t('sb.words', { n: fmtNum(st.words) })}</button>
        <span className="lw-sb-item">{t('sb.chars', { n: fmtNum(st.chars) })}</span>
        <Dropdown className="lw-sb-dd" label={t('lang.' + app.settings.proofLang)} showLabel tip={t('sb.docLang')} width={160}>
          {(close) => (['en', 'he', 'ar'] as Lang[]).map((l) => <MenuItem key={l} active={app.settings.proofLang === l} label={t('lang.' + l)} onClick={() => { app.setSettings({ proofLang: l }); close() }} />)}
        </Dropdown>
        <span className="lw-sb-item">{app.settings.defaultDir === 'rtl' ? t('dir.rtl') : t('dir.ltr')}</span>
      </div>
      <div className="lw-sb-right">
        <button type="button" className={`lw-sb-icon ${app.view === 'read' ? 'on' : ''}`} title={t('cmd.readMode')} aria-label={t('cmd.readMode')} onClick={() => app.set({ view: 'read' })}><BookOpen size={14} /></button>
        <button type="button" className={`lw-sb-icon ${app.view === 'print' ? 'on' : ''}`} title={t('cmd.printLayout')} aria-label={t('cmd.printLayout')} onClick={() => app.set({ view: 'print' })}><FileText size={14} /></button>
        <button type="button" className={`lw-sb-icon ${app.view === 'web' ? 'on' : ''}`} title={t('cmd.webLayout')} aria-label={t('cmd.webLayout')} onClick={() => app.set({ view: 'web' })}><Globe size={14} /></button>
        <span className="lw-sb-zoom" dir="ltr">
          <button type="button" className="lw-sb-icon" aria-label={t('cmd.zoomOut')} title={t('cmd.zoomOut')} onClick={() => setZoom(app.zoom - 0.1)}><Minus size={13} /></button>
          <input type="range" min={25} max={300} value={pct} aria-label={t('sb.zoom')} onChange={(e) => setZoom(Number(e.target.value) / 100)} />
          <button type="button" className="lw-sb-icon" aria-label={t('cmd.zoomIn')} title={t('cmd.zoomIn')} onClick={() => setZoom(app.zoom + 0.1)}><Plus size={13} /></button>
          <button type="button" className="lw-sb-item zoom-pct" onClick={() => setZoom(1)} title={t('cmd.zoom100')}>{pct}%</button>
        </span>
      </div>
    </footer>
  )
}

export function NavPane({ editor }: { editor: Editor }) {
  useEditorTick(editor)
  const t = useT()
  const app = useApp()
  const [tab, setTab] = useState<'headings' | 'results'>('headings')
  const [q, setQ] = useState('')
  const heads = collectHeadings(editor)
  const results = searchKey.getState(editor.state)?.results || []
  const curPos = editor.state.selection.from
  let curHead = -1
  for (const h of heads) if (h.pos <= curPos) curHead = h.index
  useEffect(() => { editor.commands.setSearch({ query: q }) ; if (q) setTab('results') }, [q, editor])
  return (
    <aside className="lw-nav" aria-label={t('nav.title')}>
      <div className="lw-side-head"><h3>{t('nav.title')}</h3><button type="button" className="lw-icon-btn" aria-label={t('close')} onClick={() => app.set({ showNav: false })}><X size={14} /></button></div>
      <div className="lw-nav-search"><Search size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('nav.search')} dir="auto" aria-label={t('nav.search')} /></div>
      <div className="lw-seg">
        <button type="button" className={tab === 'headings' ? 'on' : ''} onClick={() => setTab('headings')}>{t('nav.headings')}</button>
        <button type="button" className={tab === 'results' ? 'on' : ''} onClick={() => setTab('results')}>{t('nav.results')}{q ? ` (${results.length})` : ''}</button>
      </div>
      <div className="lw-nav-list">
        {tab === 'headings' && (heads.length === 0 ? <p className="lw-muted">{t('nav.noHeadings')}</p> : heads.map((h) => (
          <button type="button" key={h.index} className={`lw-nav-item l${h.level} ${curHead === h.index ? 'on' : ''}`} onClick={() => scrollToHeading(editor, h.index)} dir="auto">
            {h.text || '…'}<span className="lw-nav-pg">{layout.blockPages.length ? pageOfPos(h.pos) : ''}</span>
          </button>
        )))}
        {tab === 'results' && (results.length === 0 ? <p className="lw-muted">{q ? t('find.none') : ''}</p> : results.slice(0, 300).map((r, i) => {
          const $p = editor.state.doc.resolve(r.from)
          const text = $p.parent.textContent
          const off = r.from - $p.start()
          const before = text.slice(Math.max(0, off - 30), off)
          const hit = text.slice(off, off + (r.to - r.from))
          const after = text.slice(off + (r.to - r.from), off + (r.to - r.from) + 40)
          return (
            <button type="button" key={i} className="lw-nav-result" dir="auto" onClick={() => {
              editor.chain().focus().setTextSelection(r).scrollIntoView().run()
              ;(editor.view.domAtPos(r.from).node as HTMLElement)?.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' })
            }}>
              …{before}<mark>{hit}</mark>{after}…
            </button>
          )
        }))}
      </div>
    </aside>
  )
}

export function FocusExit() {
  const t = useT()
  const app = useApp()
  if (!app.focusMode && app.view !== 'read') return null
  return (
    <div className="lw-float-exit">
      {app.view === 'read' && <button type="button" onClick={() => app.set({ view: 'print' })}><X size={14} /> {t('cmd.exitRead')}</button>}
      {app.focusMode && <button type="button" onClick={() => { app.set({ focusMode: false }); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }}><Minimize2 size={14} /> {t('cmd.exitFocus')}</button>}
    </div>
  )
}

export { Sparkles, ChevronDown, MenuSep }
