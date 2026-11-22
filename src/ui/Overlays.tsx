import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Scissors, Copy, Clipboard, TextSelect, Link, Pilcrow, RemoveFormatting, Sparkles, BetweenHorizontalEnd, BetweenVerticalEnd, Trash2, X, Check, Info, AlertTriangle, Square, Wand2, Replace, ArrowDownToLine } from 'lucide-react'
import { useApp } from '../state/store'
import { useT } from '../i18n'
import { activeProvider, buildPrompt, sanitizeHtml } from '../ai/provider'
import type { AIAction } from '../ai/provider'

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  return (
    <div className="lw-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`lw-toast ${t.kind}`}>
          {t.kind === 'success' ? <Check size={15} /> : t.kind === 'error' ? <AlertTriangle size={15} /> : <Info size={15} />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  )
}

export function ContextMenu({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dom = editor.view.dom
    const onCtx = (e: MouseEvent) => {
      if (e.shiftKey) return // Shift+right-click keeps the browser menu (spelling suggestions)
      e.preventDefault()
      setPos({ x: e.clientX, y: e.clientY })
    }
    dom.addEventListener('contextmenu', onCtx)
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setPos(null) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null) }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    window.addEventListener('scroll', () => setPos(null), true)
    return () => { dom.removeEventListener('contextmenu', onCtx); window.removeEventListener('mousedown', close); window.removeEventListener('keydown', esc) }
  }, [editor])
  useEffect(() => {
    if (!pos || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    if (r.bottom > window.innerHeight || r.right > window.innerWidth) setPos({ x: Math.min(pos.x, window.innerWidth - r.width - 6), y: Math.min(pos.y, window.innerHeight - r.height - 6) })
  }, [pos])
  if (!pos) return null
  const empty = editor.state.selection.empty
  const inTable = editor.isActive('table')
  const act = (f: () => void) => () => { f(); setPos(null) }
  const exec = (c: string) => { editor.commands.focus(); if (!document.execCommand(c)) app.toast(t(c === 'paste' ? 'msg.pasteBlocked' : 'msg.copyBlocked')) }
  const item = (icon: any, label: string, f: () => void, disabled = false) => (
    <button type="button" className="lw-mi" disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={act(f)}><span className="lw-mi-icon">{icon}</span><span className="lw-mi-label">{label}</span></button>
  )
  return (
    <div className="lw-pop lw-ctx" ref={ref} style={{ top: pos.y, left: pos.x }} role="menu">
      {item(<Scissors size={15} />, t('ctx.cut'), () => exec('cut'), empty)}
      {item(<Copy size={15} />, t('ctx.copy'), () => exec('copy'), empty)}
      {item(<Clipboard size={15} />, t('ctx.paste'), async () => {
        try { const s = await navigator.clipboard.readText(); editor.chain().focus().insertContent(s).run() } catch { app.toast(t('msg.pasteBlocked')) }
      })}
      <div className="lw-msep" />
      {item(<RemoveFormatting size={15} />, t('ctx.clear'), () => editor.chain().focus().unsetAllMarks().run())}
      {item(<Pilcrow size={15} />, t('ctx.paragraph'), () => app.openDialog('paragraph'))}
      {item(<Link size={15} />, t('ctx.link'), () => app.openDialog('link'))}
      {inTable && <>
        <div className="lw-msep" />
        {item(<BetweenHorizontalEnd size={15} />, t('tbl.insBelow'), () => editor.chain().focus().addRowAfter().run())}
        {item(<BetweenVerticalEnd size={15} />, app.settings.defaultDir === 'rtl' ? t('tbl.insLeft') : t('tbl.insRight'), () => editor.chain().focus().addColumnAfter().run())}
        {item(<Trash2 size={15} />, t('tbl.delRow'), () => editor.chain().focus().deleteRow().run())}
        {item(<Trash2 size={15} />, t('tbl.delCol'), () => editor.chain().focus().deleteColumn().run())}
      </>}
      <div className="lw-msep" />
      {item(<TextSelect size={15} />, t('ctx.selectAll'), () => editor.chain().focus().selectAll().run())}
      {item(<Sparkles size={15} />, t('ctx.ai'), () => app.set({ showAI: true }), empty)}
    </div>
  )
}

const ACTIONS: AIAction[] = ['rewrite', 'grammar', 'summarize', 'expand', 'tone', 'translate', 'academic', 'explain', 'outline', 'headings', 'table', 'quiz', 'letter', 'report']

export function AIPanel({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const [available, setAvailable] = useState<boolean | null>(null)
  const [source, setSource] = useState<'selection' | 'document'>(editor.state.selection.empty ? 'document' : 'selection')
  const [action, setAction] = useState<AIAction | 'custom'>('rewrite')
  const [tone, setTone] = useState('formal')
  const [target, setTarget] = useState(app.lang === 'en' ? 'he' : 'en')
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState('')
  const [range, setRange] = useState<{ from: number; to: number } | null>(null)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => { activeProvider().available().then(setAvailable) }, [])
  useEffect(() => {
    const h = () => { if (!editor.state.selection.empty) setSource('selection') }
    editor.on('selectionUpdate', h)
    return () => { editor.off('selectionUpdate', h) }
  }, [editor])

  const run = async (act: AIAction | 'custom' = action) => {
    const { from, to, empty } = editor.state.selection
    let text: string
    if (source === 'selection') {
      if (empty) { app.toast(t('ai.noSelection')); return }
      text = editor.state.doc.textBetween(from, to, '\n\n', ' ')
      setRange({ from, to })
    } else {
      text = editor.getText({ blockSeparator: '\n\n' })
      setRange(null)
    }
    if (act === 'custom' && !custom.trim()) return
    setAction(act)
    setBusy(true); setOut('')
    abort.current = new AbortController()
    try {
      const prompt = buildPrompt(act, text.slice(0, 60000), { tone, target, custom, uiLang: app.lang })
      const res = await activeProvider().complete({ prompt, signal: abort.current.signal, onText: (s) => setOut(s) })
      setOut(res)
    } catch (e: any) {
      if (e?.name === 'AbortError') { /* stopped */ } else if (e?.code === 'not_granted' || e?.code === 'unavailable') { setAvailable(false) }
      else app.toast(e?.code === 'rate_limited' ? t('ai.rateLimited') : t('ai.error', { err: e?.message || String(e) }), 'error')
    } finally { setBusy(false) }
  }
  const html = out ? sanitizeHtml(out) : ''
  const apply = (mode: 'replace' | 'insert') => {
    if (!html) return
    const c = editor.chain().focus()
    if (mode === 'replace' && range) c.insertContentAt(range, html)
    else {
      const end = range ? editor.state.doc.resolve(range.to).after(1) : editor.state.doc.content.size
      c.insertContentAt(end, html)
    }
    c.run()
    setOut(''); app.toast(t('ai.applied'), 'success')
  }
  const tones = ['formal', 'friendly', 'concise', 'persuasive', 'simple']

  return (
    <aside className="lw-ai" aria-label={t('ai.title')}>
      <div className="lw-side-head"><h3><Sparkles size={16} /> {t('ai.title')}</h3><button type="button" className="lw-icon-btn" aria-label={t('close')} onClick={() => app.set({ showAI: false })}><X size={14} /></button></div>
      <p className="lw-muted small">{t('ai.subtitle')}</p>
      {available === false && <div className="lw-ai-warn"><AlertTriangle size={15} /> {t('ai.unavailable')}</div>}
      <div className="lw-ai-src">
        <span>{t('ai.source')}</span>
        <div className="lw-seg small">
          <button type="button" className={source === 'selection' ? 'on' : ''} onClick={() => setSource('selection')}>{t('ai.selection')}</button>
          <button type="button" className={source === 'document' ? 'on' : ''} onClick={() => setSource('document')}>{t('ai.document')}</button>
        </div>
      </div>
      <div className="lw-ai-opts">
        <label>{t('ai.tone')}<select value={tone} onChange={(e) => setTone(e.target.value)}>{tones.map((x) => <option key={x} value={x}>{t('tone.' + x)}</option>)}</select></label>
        <label>{t('ai.target')}<select value={target} onChange={(e) => setTarget(e.target.value)}>{['en', 'he', 'ar'].map((l) => <option key={l} value={l}>{t('lang.' + l)}</option>)}</select></label>
      </div>
      <div className="lw-ai-actions">
        {ACTIONS.map((a) => <button type="button" key={a} className="lw-chip" disabled={busy || available === false} onMouseDown={(e) => e.preventDefault()} onClick={() => run(a)}><Wand2 size={13} />{t('ai.act.' + a)}</button>)}
      </div>
      <div className="lw-ai-custom">
        <textarea value={custom} dir="auto" rows={2} placeholder={t('ai.custom')} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run('custom') }} />
        {busy ? <button type="button" className="lw-b" onClick={() => abort.current?.abort()}><Square size={13} /> {t('ai.stop')}</button>
          : <button type="button" className="lw-b primary" disabled={!custom.trim() || available === false} onClick={() => run('custom')}><Sparkles size={13} /> {t('ai.run')}</button>}
      </div>
      {(busy || out) && (
        <div className="lw-ai-result">
          <div className="lw-ai-result-head">{busy ? t('ai.working') : t('ai.preview')}</div>
          <div className="lw-ai-preview lw-doc" dir="auto" dangerouslySetInnerHTML={{ __html: html || '<p class="lw-muted">…</p>' }} />
          {!busy && html && (
            <div className="lw-ai-apply">
              {range && <button type="button" className="lw-b primary" onClick={() => apply('replace')}><Replace size={13} /> {t('ai.replace')}</button>}
              <button type="button" className={`lw-b ${range ? '' : 'primary'}`} onClick={() => apply('insert')}><ArrowDownToLine size={13} /> {t('ai.insert')}</button>
              <button type="button" className="lw-b" onClick={() => { navigator.clipboard?.writeText(new DOMParser().parseFromString(html, 'text/html').body.innerText).catch(() => {}) }}><Copy size={13} /> {t('ai.copy')}</button>
              <button type="button" className="lw-b" onClick={() => setOut('')}><X size={13} /> {t('ai.discard')}</button>
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
