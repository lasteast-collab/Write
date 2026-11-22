import { useEffect, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { ChevronUp, ChevronDown, X, Search } from 'lucide-react'
import { useApp, QAT_ALL } from '../state/store'
import type { Align, Lang, Margins } from '../state/types'
import { PAPER_SIZES, SPACING_PRESETS } from '../state/types'
import { useT, fmtNum } from '../i18n'
import { Modal, Field } from './controls'
import { searchKey } from '../editor/search'
import { collectHeadings, scrollToHeading, stats } from '../editor/commands'
import { SYMBOLS } from './Ribbon'
import { setZoom } from '../actions'

export function Dialogs({ editor }: { editor: Editor }) {
  const app = useApp()
  const close = () => { app.set({ dialog: null, dialogArg: null }); editor.commands.focus() }
  switch (app.dialog) {
    case 'find': return <FindPanel editor={editor} replace={!!app.dialogArg?.replace} onClose={close} />
    case 'goto': return <GotoDialog editor={editor} onClose={close} />
    case 'link': return <LinkDialog editor={editor} onClose={close} />
    case 'table': return <TableDialog editor={editor} onClose={close} />
    case 'symbol': return <SymbolDialog editor={editor} onClose={close} />
    case 'headerFooter': return <HeaderFooterDialog onClose={close} />
    case 'pageSetup': return <PageSetupDialog onClose={close} />
    case 'wordCount': return <WordCountDialog editor={editor} onClose={close} />
    case 'settings': return <SettingsDialog onClose={close} />
    case 'shortcuts': return <ShortcutsDialog onClose={close} />
    case 'watermark': return <WatermarkDialog onClose={close} />
    case 'paragraph': return <ParagraphDialog editor={editor} onClose={close} />
    default: return null
  }
}

export function ConfirmDialog() {
  const t = useT()
  const app = useApp()
  const req = app.confirmReq
  if (!req) return null
  const done = (v: 'save' | 'discard' | 'cancel') => { app.set({ confirmReq: null }); req.resolve(v) }
  return (
    <Modal title={t('app.name')} onClose={() => done('cancel')} width={420}
      footer={<><button type="button" className="lw-b primary" onClick={() => done('save')}>{t('msg.saveFirst')}</button><button type="button" className="lw-b" onClick={() => done('discard')}>{t('msg.discard')}</button><button type="button" className="lw-b" onClick={() => done('cancel')}>{t('msg.keep')}</button></>}>
      <p>{req.text}</p>
    </Modal>
  )
}

function FindPanel({ editor, replace, onClose }: { editor: Editor; replace: boolean; onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const st = searchKey.getState(editor.state)!
  const initial = (() => { const { from, to } = editor.state.selection; const s = editor.state.doc.textBetween(from, to, ' '); return s && s.length < 80 ? s : st.query })()
  const [q, setQ] = useState(initial)
  const [r, setR] = useState('')
  const [showReplace, setShowReplace] = useState(replace)
  const [o, setO] = useState({ caseSensitive: st.caseSensitive, wholeWord: st.wholeWord, regex: st.regex })
  const [, force] = useState(0)
  useEffect(() => { editor.commands.setSearch({ query: q, ...o }) }, [q, o, editor])
  useEffect(() => {
    const h = () => force((x) => x + 1)
    editor.on('transaction', h)
    return () => { editor.off('transaction', h) }
  }, [editor])
  useEffect(() => () => { editor.commands.clearSearch() }, [editor])
  useEffect(() => setShowReplace(replace), [replace])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const cur = searchKey.getState(editor.state)!
  const count = cur.results.length
  return (
    <div className="lw-find" role="dialog" aria-label={t('find.title')} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="lw-find-row">
        <button type="button" className="lw-icon-btn" onClick={() => setShowReplace(!showReplace)} aria-label={t('cmd.replace')} title={t('cmd.replace')}>{showReplace ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
        <div className="lw-find-input"><Search size={14} />
          <input autoFocus value={q} dir="auto" placeholder={t('find.find')} aria-label={t('find.find')} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? editor.commands.findPrev() : editor.commands.findNext() } }} />
          <span className="lw-find-count">{q ? (count ? t('find.position', { i: fmtNum(cur.current + 1), n: fmtNum(count) }) : t('find.none')) : ''}</span>
        </div>
        <button type="button" className="lw-icon-btn" disabled={!count} onClick={() => editor.commands.findPrev()} title={t('find.prev')} aria-label={t('find.prev')}><ChevronUp size={15} /></button>
        <button type="button" className="lw-icon-btn" disabled={!count} onClick={() => editor.commands.findNext()} title={t('find.next')} aria-label={t('find.next')}><ChevronDown size={15} /></button>
        <button type="button" className="lw-icon-btn" onClick={onClose} aria-label={t('close')}><X size={15} /></button>
      </div>
      {showReplace && (
        <div className="lw-find-row">
          <span style={{ width: 26 }} />
          <div className="lw-find-input"><input value={r} dir="auto" placeholder={t('find.replace')} aria-label={t('find.replace')} onChange={(e) => setR(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); editor.commands.replaceCurrent(r) } }} /></div>
          <button type="button" className="lw-b" disabled={!count} onClick={() => editor.commands.replaceCurrent(r)}>{t('find.replaceOne')}</button>
          <button type="button" className="lw-b" disabled={!count} onClick={() => { const n = count; editor.commands.replaceAll(r); app.toast(t('find.replaced', { n: fmtNum(n) }), 'success') }}>{t('find.replaceAll')}</button>
        </div>
      )}
      <div className="lw-find-opts">
        <label><input type="checkbox" checked={o.caseSensitive} onChange={(e) => setO({ ...o, caseSensitive: e.target.checked })} />{t('find.matchCase')}</label>
        <label><input type="checkbox" checked={o.wholeWord} onChange={(e) => setO({ ...o, wholeWord: e.target.checked })} />{t('find.wholeWord')}</label>
        <label><input type="checkbox" checked={o.regex} onChange={(e) => setO({ ...o, regex: e.target.checked })} />{t('find.regex')}</label>
      </div>
    </div>
  )
}

function GotoDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const [p, setP] = useState(String(app.currentPage))
  const heads = collectHeadings(editor)
  const go = () => {
    const n = Math.max(1, Math.min(app.pageCount, parseInt(p) || 1))
    const pages = document.querySelectorAll('.lw-page')
    if (app.view === 'print' && pages[n - 1]) (pages[n - 1] as HTMLElement).scrollIntoView({ block: 'start', behavior: 'smooth' })
    onClose()
  }
  return (
    <Modal title={t('goto.title')} onClose={onClose} width={380} footer={<><button type="button" className="lw-b primary" onClick={go}>{t('goto.go')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <Field label={`${t('goto.page')} (1–${app.pageCount})`}><input type="number" min={1} max={app.pageCount} value={p} onChange={(e) => setP(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} /></Field>
      {heads.length > 0 && <><div className="lw-field"><span>{t('goto.heading')}</span></div>
        <div className="lw-goto-heads">{heads.map((h) => <button type="button" key={h.index} className={`lw-nav-item l${h.level}`} dir="auto" onClick={() => { scrollToHeading(editor, h.index); onClose() }}>{h.text}</button>)}</div></>}
    </Modal>
  )
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const existing = editor.getAttributes('link').href || ''
  const { from, to, empty } = editor.state.selection
  const [url, setUrl] = useState(existing)
  const [text, setText] = useState(empty ? '' : editor.state.doc.textBetween(from, to, ' '))
  const apply = () => {
    let href = url.trim()
    if (!href) return onClose()
    if (!/^(https?:|mailto:|tel:|#)/i.test(href)) href = (href.includes('@') && !href.includes('/') ? 'mailto:' : 'https://') + href
    const c = editor.chain().focus()
    if (empty || existing) {
      if (existing) c.extendMarkRange('link')
      const label = text || href
      c.insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] }).run()
    } else {
      const sel = editor.state.doc.textBetween(from, to, ' ')
      if (text && text !== sel) c.insertContentAt({ from, to }, { type: 'text', text, marks: [{ type: 'link', attrs: { href } }] }).run()
      else c.setLink({ href }).run()
    }
    onClose()
  }
  return (
    <Modal title={t('link.title')} onClose={onClose} footer={<>
      {existing && <button type="button" className="lw-b" onClick={() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); onClose() }}>{t('link.remove')}</button>}
      <button type="button" className="lw-b primary" onClick={apply}>{t('link.ok')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <Field label={t('link.text')}><input value={text} dir="auto" onChange={(e) => setText(e.target.value)} /></Field>
      <Field label={t('link.url')}><input value={url} dir="ltr" placeholder="https://" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && apply()} /></Field>
    </Modal>
  )
}

function TableDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const [rows, setRows] = useState(3), [cols, setCols] = useState(3), [head, setHead] = useState(true)
  const ok = () => { editor.chain().focus().insertTable({ rows: Math.max(1, Math.min(200, rows)), cols: Math.max(1, Math.min(40, cols)), withHeaderRow: head }).run(); onClose() }
  return (
    <Modal title={t('cmd.insertTable')} onClose={onClose} width={340} footer={<><button type="button" className="lw-b primary" onClick={ok}>{t('table.insert')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <Field label={t('table.cols')}><input type="number" min={1} max={40} value={cols} onChange={(e) => setCols(+e.target.value)} /></Field>
      <Field label={t('table.rows')}><input type="number" min={1} max={200} value={rows} onChange={(e) => setRows(+e.target.value)} /></Field>
      <label className="lw-check"><input type="checkbox" checked={head} onChange={(e) => setHead(e.target.checked)} />{t('table.header')}</label>
    </Modal>
  )
}

function SymbolDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const [cat, setCat] = useState<keyof typeof SYMBOLS>('math')
  const [hex, setHex] = useState('')
  const [recent, setRecent] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('lw.recentSymbols') || '[]') } catch { return [] } })
  const ins = (s: string) => {
    editor.chain().focus().insertContent(s).run()
    const r = [s, ...recent.filter((x) => x !== s)].slice(0, 16)
    setRecent(r)
    try { localStorage.setItem('lw.recentSymbols', JSON.stringify(r)) } catch { /* ignore */ }
  }
  const cp = parseInt(hex.replace(/^(u\+|0x)/i, ''), 16)
  const valid = hex && !isNaN(cp) && cp > 0 && cp <= 0x10ffff
  return (
    <Modal title={t('symbol.title')} onClose={onClose} width={520} footer={<button type="button" className="lw-b" onClick={onClose}>{t('close')}</button>}>
      <div className="lw-seg small wrap">{(Object.keys(SYMBOLS) as (keyof typeof SYMBOLS)[]).map((c) => <button type="button" key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{t('symbol.' + c)}</button>)}</div>
      <div className="lw-sym-grid big">{SYMBOLS[cat].map((s) => <button type="button" key={s} onMouseDown={(e) => e.preventDefault()} onClick={() => ins(s)} title={'U+' + s.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}>{/^[֑-ׇً-ْ]$/.test(s) ? '◌' + s : s}</button>)}</div>
      {recent.length > 0 && <><div className="lw-field"><span>{t('symbol.recent')}</span></div><div className="lw-sym-grid">{recent.map((s) => <button type="button" key={s} onMouseDown={(e) => e.preventDefault()} onClick={() => ins(s)}>{s}</button>)}</div></>}
      <div className="lw-uni-row">
        <Field label={t('symbol.unicode')}><input value={hex} dir="ltr" placeholder="2603" onChange={(e) => setHex(e.target.value)} /></Field>
        <span className="lw-uni-prev">{valid ? String.fromCodePoint(cp) : ''}</span>
        <button type="button" className="lw-b primary" disabled={!valid} onClick={() => ins(String.fromCodePoint(cp))}>{t('symbol.insert')}</button>
      </div>
    </Modal>
  )
}

function AlignPick({ value, onChange }: { value: Align; onChange: (a: Align) => void }) {
  const t = useT()
  return <select value={value} onChange={(e) => onChange(e.target.value as Align)}><option value="left">{t('lbl.left')}</option><option value="center">{t('lbl.center')}</option><option value="right">{t('lbl.right')}</option></select>
}

function HeaderFooterDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const s = app.settings
  const [h, setH] = useState(s.header), [f, setF] = useState(s.footer), [pn, setPn] = useState(s.pageNumbers), [first, setFirst] = useState(s.differentFirstPage)
  const ok = () => { app.setSettings({ header: h, footer: f, pageNumbers: pn, differentFirstPage: first }); onClose() }
  return (
    <Modal title={t('hf.title')} onClose={onClose} width={520} footer={<><button type="button" className="lw-b primary" onClick={ok}>{t('ok')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <div className="lw-2col">
        <Field label={t('hf.header')}><input autoFocus={app.dialogArg === 'header'} value={h.text} dir="auto" onChange={(e) => setH({ ...h, text: e.target.value })} /></Field>
        <Field label={t('hf.align')}><AlignPick value={h.align} onChange={(a) => setH({ ...h, align: a })} /></Field>
        <Field label={t('hf.footer')}><input autoFocus={app.dialogArg === 'footer'} value={f.text} dir="auto" onChange={(e) => setF({ ...f, text: e.target.value })} /></Field>
        <Field label={t('hf.align')}><AlignPick value={f.align} onChange={(a) => setF({ ...f, align: a })} /></Field>
      </div>
      <p className="lw-muted small" dir="auto">{t('hf.fields')}</p>
      <h4>{t('hf.pageNumbers')}</h4>
      <div className="lw-3col">
        <Field label={t('hf.position')}><select value={pn.position} onChange={(e) => setPn({ ...pn, position: e.target.value as any })}><option value="none">{t('pn.none')}</option><option value="header">{t('pn.header')}</option><option value="footer">{t('pn.footer')}</option></select></Field>
        <Field label={t('hf.align')}><AlignPick value={pn.align} onChange={(a) => setPn({ ...pn, align: a })} /></Field>
        <Field label={t('hf.format')}><select value={pn.format} onChange={(e) => setPn({ ...pn, format: e.target.value as any })}><option value="n">{t('pn.fmt.n')}</option><option value="page-n">{t('pn.fmt.page')}</option><option value="n-of-N">{t('pn.fmt.of')}</option></select></Field>
      </div>
      <label className="lw-check"><input type="checkbox" checked={first} onChange={(e) => setFirst(e.target.checked)} />{t('hf.firstPage')}</label>
    </Modal>
  )
}

function PageSetupDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const s = app.settings
  const [m, setM] = useState<Margins>({ ...s.margins })
  const [paper, setPaper] = useState(s.paper), [w, setW] = useState(s.width), [h, setH] = useState(s.height), [o, setO] = useState(s.orientation)
  const ok = () => {
    const clamp = (v: number) => Math.max(0, Math.min(150, v || 0))
    app.setSettings({ margins: { top: clamp(m.top), right: clamp(m.right), bottom: clamp(m.bottom), left: clamp(m.left) }, paper, width: Math.max(50, Math.min(1200, w)), height: Math.max(50, Math.min(1200, h)), orientation: o })
    onClose()
  }
  return (
    <Modal title={t('ps.title')} onClose={onClose} width={480} footer={<><button type="button" className="lw-b primary" onClick={ok}>{t('ok')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <h4>{t('ps.margins')}</h4>
      <div className="lw-2col">
        {(['top', 'bottom', 'left', 'right'] as const).map((k) => <Field key={k} label={t('lbl.' + k)}><input type="number" step="0.5" value={m[k]} onChange={(e) => setM({ ...m, [k]: +e.target.value })} /></Field>)}
      </div>
      <h4>{t('ps.paper')}</h4>
      <div className="lw-2col">
        <Field label={t('cmd.size')}><select value={paper} onChange={(e) => { const v = e.target.value; setPaper(v); if (PAPER_SIZES[v]) { setW(PAPER_SIZES[v][0]); setH(PAPER_SIZES[v][1]) } }}>
          {Object.keys(PAPER_SIZES).map((p) => <option key={p}>{p}</option>)}<option value="Custom">{t('ps.custom')}</option></select></Field>
        <Field label={t('cmd.orientation')}><select value={o} onChange={(e) => setO(e.target.value as any)}><option value="portrait">{t('o.portrait')}</option><option value="landscape">{t('o.landscape')}</option></select></Field>
        <Field label={`${t('lbl.width')} (${t('lbl.mm')})`}><input type="number" value={w} onChange={(e) => { setW(+e.target.value); setPaper('Custom') }} /></Field>
        <Field label={`${t('lbl.height')} (${t('lbl.mm')})`}><input type="number" value={h} onChange={(e) => { setH(+e.target.value); setPaper('Custom') }} /></Field>
      </div>
    </Modal>
  )
}

function WordCountDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const s = stats(editor)
  const rows: [string, string][] = [
    [t('wc.pages'), fmtNum(app.pageCount)], [t('wc.words'), fmtNum(s.words)], [t('wc.chars'), fmtNum(s.chars)], [t('wc.charsNoSpace'), fmtNum(s.charsNoSpaces)],
    [t('wc.paragraphs'), fmtNum(s.paragraphs)], [t('wc.lines'), fmtNum(s.lines)], [t('wc.reading'), t('wc.minutes', { n: fmtNum(s.readingMinutes) })],
  ]
  return (
    <Modal title={t('wc.title')} onClose={onClose} width={360} footer={<button type="button" className="lw-b primary" onClick={onClose}>{t('close')}</button>}>
      <table className="lw-stats"><tbody>{rows.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
    </Modal>
  )
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const app = useApp()
  return (
    <Modal title={t('set.title')} onClose={onClose} width={520} footer={<button type="button" className="lw-b primary" onClick={onClose}>{t('set.close')}</button>}>
      <h4>{t('set.general')}</h4>
      <div className="lw-2col">
        <Field label={t('set.language')}><select value={app.lang} onChange={(e) => app.set({ lang: e.target.value as Lang })}>{(['en', 'he', 'ar'] as Lang[]).map((l) => <option key={l} value={l}>{t('lang.' + l)}</option>)}</select></Field>
        <Field label={t('set.theme')}><select value={app.theme} onChange={(e) => app.set({ theme: e.target.value as any })}><option value="light">{t('set.light')}</option><option value="dark">{t('set.dark')}</option></select></Field>
      </div>
      <label className="lw-check"><input type="checkbox" checked={app.autosave} onChange={(e) => app.set({ autosave: e.target.checked })} />{t('set.autosave')}</label>
      <label className="lw-check"><input type="checkbox" checked={app.spellcheck} onChange={(e) => app.set({ spellcheck: e.target.checked })} />{t('set.spell')}</label>
      <h4>{t('set.qat')}</h4>
      <p className="lw-muted small">{t('set.qatHint')}</p>
      <div className="lw-qat-checks">{QAT_ALL.map((q) => (
        <label className="lw-check" key={q}><input type="checkbox" checked={app.qat.includes(q)} onChange={() => app.set({ qat: app.qat.includes(q) ? app.qat.filter((x) => x !== q) : QAT_ALL.filter((x) => x === q || app.qat.includes(x)) })} />{t('qat.' + q)}</label>
      ))}</div>
      <h4>{t('set.ai')}</h4>
      <p className="lw-muted small">{t('set.aiHint')}</p>
      <p><button type="button" className="lw-link" onClick={() => app.openDialog('shortcuts')}>{t('set.shortcuts')}</button></p>
    </Modal>
  )
}

export const SHORTCUTS: [string, string][] = [
  ['sc.new', 'Ctrl+Alt+N'], ['sc.open', 'Ctrl+O'], ['sc.save', 'Ctrl+S'], ['sc.print', 'Ctrl+P'], ['sc.undo', 'Ctrl+Z'], ['sc.redo', 'Ctrl+Y / Ctrl+Shift+Z'],
  ['sc.find', 'Ctrl+F'], ['sc.replace', 'Ctrl+H'], ['sc.goto', 'Ctrl+G'], ['sc.selectAll', 'Ctrl+A'], ['sc.bold', 'Ctrl+B'], ['sc.italic', 'Ctrl+I'], ['sc.underline', 'Ctrl+U'],
  ['sc.dbl', 'Ctrl+Shift+D'], ['sc.grow', 'Ctrl+]'], ['sc.shrink', 'Ctrl+['], ['sc.left', 'Ctrl+L'], ['sc.center', 'Ctrl+E'], ['sc.right', 'Ctrl+R'],
  ['sc.justify', 'Ctrl+J'], ['sc.rtl', 'Ctrl + Right Shift'], ['sc.ltr', 'Ctrl + Left Shift'], ['sc.pageBreak', 'Ctrl+Enter'], ['sc.link', 'Ctrl+K'],
  ['sc.h1', 'Ctrl+Alt+1…3'], ['sc.normal', 'Ctrl+Alt+0'], ['sc.bullets', 'Ctrl+Shift+8'], ['sc.numbers', 'Ctrl+Shift+7'], ['sc.help', 'F1'],
]

function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <Modal title={t('sc.title')} onClose={onClose} width={520} footer={<button type="button" className="lw-b primary" onClick={onClose}>{t('close')}</button>}>
      <table className="lw-stats sc"><tbody>{SHORTCUTS.map(([k, v]) => <tr key={k}><th>{t(k)}</th><td><kbd dir="ltr">{v}</kbd></td></tr>)}</tbody></table>
    </Modal>
  )
}

function WatermarkDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const [v, setV] = useState(app.settings.watermark)
  return (
    <Modal title={t('cmd.watermark')} onClose={onClose} width={360} footer={<><button type="button" className="lw-b primary" onClick={() => { app.setSettings({ watermark: v.trim() }); onClose() }}>{t('ok')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <Field label={t('wm.prompt')}><input value={v} dir="auto" maxLength={40} onChange={(e) => setV(e.target.value)} /></Field>
    </Modal>
  )
}

function ParagraphDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const t = useT()
  const app = useApp()
  const p = editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')
  const [v, setV] = useState({
    indent: ((p.indent || 0) * 1.27).toFixed(2), indentEnd: String(p.indentEnd || 0), before: String(p.spaceBefore ?? 0),
    after: String(p.spaceAfter ?? SPACING_PRESETS[app.settings.spacingPreset]?.after ?? 8), line: p.lineHeight || '', dir: p.dir || '', align: p.textAlign || '',
  })
  const ok = () => {
    editor.chain().focus()
      .setParagraphAttr('indent', Math.max(0, Math.round(Number(v.indent) / 1.27)))
      .setParagraphAttr('indentEnd', Math.max(0, Number(v.indentEnd) || 0))
      .setParagraphAttr('spaceBefore', Number(v.before) || null)
      .setParagraphAttr('spaceAfter', v.after === '' ? null : Number(v.after))
      .setParagraphAttr('lineHeight', v.line || null)
      .setParagraphAttr('dir', v.dir || null)
      .run()
    if (v.align) editor.chain().setTextAlign(v.align).run(); else editor.chain().unsetTextAlign().run()
    onClose()
  }
  const set = (k: keyof typeof v) => (e: any) => setV({ ...v, [k]: e.target.value })
  return (
    <Modal title={t('para.title')} onClose={onClose} width={480} footer={<><button type="button" className="lw-b primary" onClick={ok}>{t('ok')}</button><button type="button" className="lw-b" onClick={onClose}>{t('cancel')}</button></>}>
      <div className="lw-2col">
        <Field label={t('para.alignment')}><select value={v.align} onChange={set('align')}><option value="">{t('cmd.automatic')}</option><option value="left">{t('lbl.left')}</option><option value="center">{t('lbl.center')}</option><option value="right">{t('lbl.right')}</option><option value="justify">{t('cmd.justify').replace(/\s*\(.*\)/, '')}</option></select></Field>
        <Field label={t('para.direction')}><select value={v.dir} onChange={set('dir')}><option value="">{t('cmd.dirAuto')}</option><option value="ltr">{t('dir.ltr')}</option><option value="rtl">{t('dir.rtl')}</option></select></Field>
        <Field label={t('para.indentStart')}><input type="number" step="0.5" min="0" value={v.indent} onChange={set('indent')} /></Field>
        <Field label={t('para.indentEnd')}><input type="number" step="0.5" min="0" value={v.indentEnd} onChange={set('indentEnd')} /></Field>
        <Field label={t('para.before')}><input type="number" step="6" min="0" value={v.before} onChange={set('before')} /></Field>
        <Field label={t('para.after')}><input type="number" step="6" min="0" value={v.after} onChange={set('after')} /></Field>
        <Field label={t('para.line')}><select value={v.line} onChange={set('line')}><option value="">{t('sp.default')}</option>{['1', '1.15', '1.5', '2', '2.5', '3'].map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
    </Modal>
  )
}

export { setZoom }
