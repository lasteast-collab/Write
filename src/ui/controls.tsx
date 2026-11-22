import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, X } from 'lucide-react'
import type { Editor } from '@tiptap/react'
import { useT } from '../i18n'

/** Re-render on every editor transaction (batched per animation frame). */
export function useEditorTick(editor: Editor | null) {
  const [, force] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    if (!editor) return
    let raf = 0
    const h = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; force() }) }
    editor.on('transaction', h)
    return () => { editor.off('transaction', h); if (raf) cancelAnimationFrame(raf) }
  }, [editor])
}

const keep = (e: React.MouseEvent) => e.preventDefault() // keep editor selection when clicking ribbon

interface BtnProps {
  icon?: ReactNode
  label?: string
  tip?: string
  onClick?: () => void
  active?: boolean
  disabled?: boolean
  big?: boolean
  showLabel?: boolean
  className?: string
  children?: ReactNode
}
export function Btn({ icon, label, tip, onClick, active, disabled, big, showLabel, className = '', children }: BtnProps) {
  return (
    <button
      type="button"
      className={`lw-btn ${big ? 'big' : ''} ${active ? 'active' : ''} ${className}`}
      title={tip || label}
      aria-label={tip || label}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onMouseDown={keep}
      onClick={onClick}
    >
      {icon}
      {(big || showLabel) && label && <span className="lw-btn-label">{label}</span>}
      {children}
    </button>
  )
}

export function Group({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`lw-group ${className}`} role="group" aria-label={label}>
      <div className="lw-group-body">{children}</div>
      <div className="lw-group-label">{label}</div>
    </div>
  )
}
export const Row = ({ children }: { children: ReactNode }) => <div className="lw-row">{children}</div>
export const Col = ({ children }: { children: ReactNode }) => <div className="lw-col">{children}</div>
export const Sep = () => <span className="lw-vsep" />

/** A button that opens a floating panel. The panel closes on outside click or Escape. */
export function Dropdown({ icon, label, tip, big, showLabel, active, disabled, children, width, split, onMain, className = '' }: {
  icon?: ReactNode; label?: string; tip?: string; big?: boolean; showLabel?: boolean; active?: boolean; disabled?: boolean
  children: ReactNode | ((close: () => void) => ReactNode); width?: number; split?: boolean; onMain?: () => void; className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0 })
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const rtl = getComputedStyle(ref.current).direction === 'rtl'
    const w = width || 220
    if (rtl) setPos({ top: r.bottom + 2, right: Math.max(4, window.innerWidth - r.right) })
    else setPos({ top: r.bottom + 2, left: Math.max(4, Math.min(r.left, window.innerWidth - w - 8)) })
  }, [open, width])
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node) || pop.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [open])
  const close = () => setOpen(false)
  return (
    <div className={`lw-dd ${split ? 'split' : ''} ${className}`} ref={ref}>
      {split ? (
        <>
          <button type="button" className={`lw-btn ${big ? 'big' : ''} ${active ? 'active' : ''}`} title={tip || label} aria-label={tip || label} disabled={disabled} onMouseDown={keep} onClick={onMain}>
            {icon}{(big || showLabel) && label && <span className="lw-btn-label">{label}</span>}
          </button>
          <button type="button" className="lw-btn lw-dd-arrow" aria-haspopup="menu" aria-expanded={open} title={tip || label} disabled={disabled} onMouseDown={keep} onClick={() => setOpen(!open)}><ChevronDown size={12} /></button>
        </>
      ) : (
        <button type="button" className={`lw-btn ${big ? 'big' : ''} ${active || open ? 'active' : ''}`} title={tip || label} aria-label={tip || label} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onMouseDown={keep} onClick={() => setOpen(!open)}>
          {icon}{(big || showLabel) && label && <span className="lw-btn-label">{label}</span>}<ChevronDown size={11} className="lw-caret" />
        </button>
      )}
      {open && createPortal(
        <div className="lw-pop" ref={pop} role="menu" style={{ ...pos, width: width || undefined }} onMouseDown={(e) => { if ((e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'SELECT' && (e.target as HTMLElement).tagName !== 'TEXTAREA') e.preventDefault() }}>
          {typeof children === 'function' ? children(close) : children}
        </div>,
        document.querySelector('.lw-app') || document.body,
      )}
    </div>
  )
}

export function MenuItem({ icon, label, hint, onClick, active, disabled, style }: { icon?: ReactNode; label: ReactNode; hint?: string; onClick?: () => void; active?: boolean; disabled?: boolean; style?: React.CSSProperties }) {
  return (
    <button type="button" role="menuitem" className={`lw-mi ${active ? 'active' : ''}`} disabled={disabled} onMouseDown={keep} onClick={onClick} style={style}>
      <span className="lw-mi-icon">{icon}</span><span className="lw-mi-label">{label}</span>{hint && <span className="lw-mi-hint">{hint}</span>}
    </button>
  )
}
export const MenuSep = () => <div className="lw-msep" />
export const MenuHead = ({ children }: { children: ReactNode }) => <div className="lw-mhead">{children}</div>

export const PALETTE = [
  ['#000000', '#262626', '#595959', '#7f7f7f', '#a5a5a5', '#d9d9d9', '#ffffff'],
  ['#1d4fa3', '#2563eb', '#0ea5e9', '#0f766e', '#16a34a', '#65a30d', '#ca8a04'],
  ['#ea580c', '#dc2626', '#be123c', '#c026d3', '#7c3aed', '#4338ca', '#78350f'],
  ['#dbeafe', '#e0f2fe', '#ccfbf1', '#dcfce7', '#fef9c3', '#ffedd5', '#fee2e2'],
]
export const HIGHLIGHTS = ['#fef08a', '#bbf7d0', '#a5f3fc', '#fbcfe8', '#c7d2fe', '#fed7aa', '#d9d9d9', '#fde047', '#86efac', '#f9a8d4']

export function ColorGrid({ colors, onPick, onNone, noneLabel, close }: { colors: string[][] | string[]; onPick: (c: string) => void; onNone?: () => void; noneLabel?: string; close: () => void }) {
  const rows = Array.isArray(colors[0]) ? (colors as string[][]) : [colors as string[]]
  return (
    <div className="lw-colors">
      {onNone && <MenuItem label={noneLabel || ''} icon={<span className="lw-swatch none" />} onClick={() => { onNone(); close() }} />}
      {rows.map((r, i) => (
        <div className="lw-color-row" key={i}>
          {r.map((c) => <button type="button" key={c} className="lw-swatch" style={{ background: c }} title={c} aria-label={c} onMouseDown={keep} onClick={() => { onPick(c); close() }} />)}
        </div>
      ))}
      <label className="lw-color-custom">
        <input type="color" onChange={(e) => onPick(e.target.value)} onBlur={close} />
        <span>{useT()('custom')}</span>
      </label>
    </div>
  )
}

export function Modal({ title, onClose, children, footer, width = 460, className = '' }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number; className?: string }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', k, true)
    const first = box.current?.querySelector<HTMLElement>('input,select,textarea,button.primary')
    first?.focus()
    return () => window.removeEventListener('keydown', k, true)
  }, [onClose])
  return (
    <div className="lw-modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`lw-modal ${className}`} role="dialog" aria-modal="true" aria-label={title} style={{ width }} ref={box}>
        <div className="lw-modal-head"><h2>{title}</h2><button type="button" className="lw-icon-btn" onClick={onClose} aria-label={t('close')} title={t('close')}><X size={16} /></button></div>
        <div className="lw-modal-body">{children}</div>
        {footer && <div className="lw-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="lw-field"><span>{label}</span>{children}</label>
}
