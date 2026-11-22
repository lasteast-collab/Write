import { useState } from 'react'
import type { Editor } from '@tiptap/react'
import { NodeSelection } from '@tiptap/pm/state'
import {
  Clipboard, Scissors, Copy, Paintbrush, Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Highlighter, Baseline,
  CaseSensitive, RemoveFormatting, AArrowUp, AArrowDown, List, ListOrdered, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  PilcrowLeft, PilcrowRight, ListIndentIncrease, ListIndentDecrease, ArrowDownAZ, ArrowUpZA, Pilcrow, PaintBucket, Square, Search, Replace,
  Navigation, TextSelect, FileText, FilePlus, SeparatorHorizontal, Table, Image as ImageIcon, Minus, Link, Unlink, PanelTop, PanelBottom,
  Hash, CalendarClock, Omega, TableOfContents, RefreshCw, Trash2, Palette, Type, Stamp, Frame, RectangleVertical, RectangleHorizontal,
  Scaling, Proportions, SpellCheck, Languages, BookOpen, Printer, Globe, PanelLeft, ZoomIn, ZoomOut, Moon, Sun, Focus, Sparkles,
  BetweenHorizontalStart, BetweenHorizontalEnd, BetweenVerticalStart, BetweenVerticalEnd, TableCellsMerge, TableCellsSplit,
  AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, WrapText, RotateCw, Blend, ScanText, Ruler as RulerIcon,
  ChevronUp, MoveVertical, Rows3, Maximize, Calculator, Clock,
} from 'lucide-react'
import { useApp } from '../state/store'
import { useT, LOCALES } from '../i18n'
import { Btn, Group, Row, Col, Dropdown, MenuItem, MenuSep, MenuHead, ColorGrid, PALETTE, HIGHLIGHTS, Sep, useEditorTick } from './controls'
import { FONTS, FONT_SIZES, THEMES, HEADING_COLORS, fontStack, fontNameFromCss } from '../state/fonts'
import { MARGIN_PRESETS, PAPER_SIZES, SPACING_PRESETS } from '../state/types'
import type { Lang } from '../state/types'
import {
  STYLE_IDS, applyStyle, currentStyle, changeCase, sortParagraphs, textToTable, tableToText, sortTable, insertToc, updateToc,
  removeToc, captureFormat, insertCoverPage, stats,
} from '../editor/commands'
import type { StyleId } from '../editor/commands'
import { setZoom, fitZoom, printDocument } from '../actions'

const sz = 16
const SZ = 26

function insertImageFiles(editor: Editor, files: FileList | File[], toast: (s: string, k?: any) => void, t: (k: string) => string) {
  for (const f of Array.from(files)) {
    if (!f.type.startsWith('image/')) { toast(t('img.invalid'), 'error'); continue }
    if (f.size > 15 * 1024 * 1024) { toast(t('img.tooBig'), 'error'); continue }
    const r = new FileReader()
    r.onload = () => {
      const img = new window.Image()
      img.onload = () => {
        const maxW = 560
        editor.chain().focus().setImage({ src: r.result as string, alt: f.name.replace(/\.[^.]+$/, '') }).run()
        if (img.naturalWidth > maxW) editor.commands.updateAttributes('image', { width: maxW })
      }
      img.src = r.result as string
    }
    r.readAsDataURL(f)
  }
}
export { insertImageFiles }

export function Ribbon({ editor }: { editor: Editor }) {
  useEditorTick(editor)
  const t = useT()
  const app = useApp()
  const inTable = editor.isActive('table')
  const sel = editor.state.selection
  const imgSelected = sel instanceof NodeSelection && sel.node.type.name === 'image'
  const tabs: { id: string; ctx?: boolean }[] = [
    { id: 'home' }, { id: 'insert' }, { id: 'design' }, { id: 'layout' }, { id: 'references' }, { id: 'review' }, { id: 'view' },
  ]
  if (inTable) tabs.push({ id: 'table', ctx: true })
  if (imgSelected) tabs.push({ id: 'picture', ctx: true })
  let active = app.activeTab
  if ((active === 'table' && !inTable) || (active === 'picture' && !imgSelected)) active = 'home'

  return (
    <div className={`lw-ribbon ${app.ribbonCollapsed ? 'collapsed' : ''}`}>
      <div className="lw-tabs" role="tablist">
        <button type="button" className="lw-tab file" onClick={() => app.set({ backstage: 'home' })}>{t('tab.file')}</button>
        {tabs.map((tb) => (
          <button type="button" key={tb.id} role="tab" aria-selected={active === tb.id}
            className={`lw-tab ${active === tb.id ? 'active' : ''} ${tb.ctx ? 'ctx' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => app.set({ activeTab: tb.id, ribbonCollapsed: false })}
            onDoubleClick={() => app.set({ ribbonCollapsed: !app.ribbonCollapsed })}>
            {t('tab.' + tb.id)}
          </button>
        ))}
        <div className="lw-tabs-spacer" />
        <button type="button" className="lw-tab ai" onClick={() => app.set({ showAI: !app.showAI })} aria-pressed={app.showAI}><Sparkles size={14} /> {t('cmd.aiPanel')}</button>
      </div>
      {!app.ribbonCollapsed && (
        <div className="lw-panel" role="tabpanel">
          {active === 'home' && <HomeTab editor={editor} />}
          {active === 'insert' && <InsertTab editor={editor} />}
          {active === 'design' && <DesignTab />}
          {active === 'layout' && <LayoutTab editor={editor} />}
          {active === 'references' && <ReferencesTab editor={editor} />}
          {active === 'review' && <ReviewTab editor={editor} />}
          {active === 'view' && <ViewTab />}
          {active === 'table' && <TableTab editor={editor} />}
          {active === 'picture' && <PictureTab editor={editor} />}
          <button type="button" className="lw-collapse" title={t('ribbon.collapse')} aria-label={t('ribbon.collapse')} onClick={() => app.set({ ribbonCollapsed: true })}><ChevronUp size={14} /></button>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- HOME
function HomeTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const locale = LOCALES[app.lang]
  const ts = editor.getAttributes('textStyle')
  const fontName = fontNameFromCss(ts.fontFamily) || app.settings.bodyFont
  const curSize = ts.fontSize ? parseFloat(ts.fontSize) : app.settings.fontSize
  const para = editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')
  const align = para.textAlign
  const style = currentStyle(editor)
  const [lastColor, setLastColor] = useState('#dc2626')
  const [lastHl, setLastHl] = useState('#fef08a')

  const setSize = (n: number) => { if (n > 0 && n < 1000) editor.chain().focus().setFontSize(`${n}pt`).run() }
  const step = (dir: 1 | -1) => {
    const list = FONT_SIZES
    const next = dir > 0 ? list.find((s) => s > curSize) ?? curSize + 10 : [...list].reverse().find((s) => s < curSize) ?? Math.max(1, curSize - 1)
    setSize(next)
  }
  const doClip = async (kind: 'cut' | 'copy' | 'paste') => {
    editor.commands.focus()
    if (kind === 'paste') {
      try {
        const text = await navigator.clipboard.readText()
        editor.chain().focus().insertContent(text.split('\n').map((l) => ({ type: 'paragraph', content: l ? [{ type: 'text', text: l }] : [] }))).run()
      } catch { app.toast(t('msg.pasteBlocked')) }
      return
    }
    const ok = document.execCommand(kind)
    if (!ok) app.toast(t('msg.copyBlocked'))
  }
  const byScript = (s: string) => FONTS.filter((f) => f.script === s)

  return (
    <>
      <Group label={t('grp.clipboard')}>
        <Dropdown split big icon={<Clipboard size={SZ} />} label={t('cmd.paste')} tip={t('tip.paste')} onMain={() => doClip('paste')} width={300}>
          {(close) => (
            <>
              <MenuHead>{t('cmd.pasteSpecial')}</MenuHead>
              <MenuItem icon={<Type size={sz} />} label={t('cmd.pastePlain')} active={app.pastePlainOnce} onClick={() => { app.set({ pastePlainOnce: true }); app.toast(t('msg.pastePlainArmed')); close() }} />
              <MenuSep />
              <MenuHead>{t('cmd.clipboardHistory')}</MenuHead>
              {app.clipboard.length === 0 && <div className="lw-pop-note">{t('clip.empty')}</div>}
              {app.clipboard.map((c) => (
                <MenuItem key={c.id} label={<span className="lw-clip-item" dir="auto">{c.text.slice(0, 80) || '…'}</span>} onClick={() => { editor.chain().focus().insertContent(c.html).run(); close() }} />
              ))}
              {app.clipboard.length > 0 && <><MenuSep /><MenuItem icon={<Trash2 size={sz} />} label={t('clip.clear')} onClick={() => { app.set({ clipboard: [] }); close() }} /></>}
            </>
          )}
        </Dropdown>
        <Col>
          <Btn icon={<Scissors size={sz} />} label={t('cmd.cut')} tip={t('tip.cut')} showLabel onClick={() => doClip('cut')} disabled={editor.state.selection.empty} />
          <Btn icon={<Copy size={sz} />} label={t('cmd.copy')} tip={t('tip.copy')} showLabel onClick={() => doClip('copy')} disabled={editor.state.selection.empty} />
          <Btn icon={<Paintbrush size={sz} />} label={t('cmd.formatPainter')} tip={t('tip.formatPainter')} showLabel active={!!app.painter}
            onClick={() => { if (app.painter) app.set({ painter: null }); else { app.set({ painter: captureFormat(editor) }); app.toast(t('msg.painterArmed')) } }} />
        </Col>
      </Group>

      <Group label={t('grp.font')}>
        <Col>
          <Row>
            <Dropdown className="lw-font-dd" label={fontName} tip={t('cmd.fontFamily')} showLabel width={280}>
              {(close) => <FontMenu close={close} current={fontName} onPick={(stack) => { if (stack) editor.chain().focus().setFontFamily(stack).run(); else editor.chain().focus().unsetFontFamily().run(); close() }} />}
            </Dropdown>
            <input className="lw-size-input" aria-label={t('cmd.fontSize')} title={t('cmd.fontSize')} list="lw-sizes" key={curSize} defaultValue={curSize}
              onKeyDown={(e) => { if (e.key === 'Enter') { setSize(parseFloat((e.target as HTMLInputElement).value)); e.preventDefault() } }}
              onBlur={(e) => { const v = parseFloat(e.target.value); if (v && v !== curSize) setSize(v) }} />
            <datalist id="lw-sizes">{FONT_SIZES.map((s) => <option key={s} value={s} />)}</datalist>
            <Btn icon={<AArrowUp size={sz} />} tip={t('cmd.grow')} onClick={() => step(1)} />
            <Btn icon={<AArrowDown size={sz} />} tip={t('cmd.shrink')} onClick={() => step(-1)} />
            <Dropdown icon={<CaseSensitive size={sz} />} tip={t('cmd.changeCase')} width={210}>
              {(close) => (['sentence', 'lower', 'upper', 'title', 'toggle'] as const).map((m) => (
                <MenuItem key={m} label={t('case.' + m)} onClick={() => { changeCase(editor, m, LOCALES[app.settings.proofLang]); close() }} />
              ))}
            </Dropdown>
            <Btn icon={<RemoveFormatting size={sz} />} tip={t('cmd.clearFormat')} onClick={() => editor.chain().focus().unsetAllMarks().setParagraphAttr('shading', null).setParagraphAttr('border', null).run()} />
          </Row>
          <Row>
            <Btn icon={<Bold size={sz} />} tip={t('cmd.bold')} active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} />
            <Btn icon={<Italic size={sz} />} tip={t('cmd.italic')} active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} />
            <Dropdown split icon={<Underline size={sz} />} tip={t('cmd.underline')} active={editor.isActive('underline') || editor.isActive('doubleUnderline')}
              onMain={() => { if (editor.isActive('doubleUnderline')) editor.chain().focus().toggleDoubleUnderline().run(); else editor.chain().focus().toggleUnderline().run() }} width={210}>
              {(close) => (
                <>
                  <MenuItem icon={<Underline size={sz} />} label={t('cmd.underline')} active={editor.isActive('underline')} onClick={() => { editor.chain().focus().unsetMark('doubleUnderline').toggleUnderline().run(); close() }} />
                  <MenuItem icon={<span className="lw-dbl-icon">U</span>} label={t('cmd.dblUnderline')} active={editor.isActive('doubleUnderline')} onClick={() => { editor.chain().focus().toggleDoubleUnderline().run(); close() }} />
                </>
              )}
            </Dropdown>
            <Btn icon={<Strikethrough size={sz} />} tip={t('cmd.strike')} active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()} />
            <Btn icon={<Subscript size={sz} />} tip={t('cmd.sub')} active={editor.isActive('subscript')} onClick={() => editor.chain().focus().unsetSuperscript().toggleSubscript().run()} />
            <Btn icon={<Superscript size={sz} />} tip={t('cmd.sup')} active={editor.isActive('superscript')} onClick={() => editor.chain().focus().unsetSubscript().toggleSuperscript().run()} />
            <Sep />
            <Dropdown split icon={<span className="lw-color-btn"><Highlighter size={sz} /><i style={{ background: lastHl }} /></span>} tip={t('cmd.highlight')} onMain={() => editor.chain().focus().toggleHighlight({ color: lastHl }).run()} width={232}>
              {(close) => <ColorGrid colors={HIGHLIGHTS} close={close} noneLabel={t('cmd.noColor')} onNone={() => editor.chain().focus().unsetHighlight().run()} onPick={(c) => { setLastHl(c); editor.chain().focus().setHighlight({ color: c }).run() }} />}
            </Dropdown>
            <Dropdown split icon={<span className="lw-color-btn"><Baseline size={sz} /><i style={{ background: lastColor }} /></span>} tip={t('cmd.fontColor')} onMain={() => editor.chain().focus().setColor(lastColor).run()} width={232}>
              {(close) => <ColorGrid colors={PALETTE} close={close} noneLabel={t('cmd.automatic')} onNone={() => editor.chain().focus().unsetColor().run()} onPick={(c) => { setLastColor(c); editor.chain().focus().setColor(c).run() }} />}
            </Dropdown>
          </Row>
        </Col>
      </Group>

      <Group label={t('grp.paragraph')}>
        <Col>
          <Row>
            <Btn icon={<List size={sz} className="flip-rtl" />} tip={t('cmd.bullets')} active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
            <Btn icon={<ListOrdered size={sz} className="flip-rtl" />} tip={t('cmd.numbering')} active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} />
            <Btn icon={<ListIndentDecrease size={sz} className="flip-rtl" />} tip={t('cmd.indentLess')} onClick={() => editor.chain().focus().changeIndent(-1).run()} />
            <Btn icon={<ListIndentIncrease size={sz} className="flip-rtl" />} tip={t('cmd.indentMore') + ' — ' + t('cmd.multilevel')} onClick={() => editor.chain().focus().changeIndent(1).run()} />
            <Dropdown icon={<ArrowDownAZ size={sz} />} tip={t('cmd.sort')} width={180}>
              {(close) => (
                <>
                  <MenuItem icon={<ArrowDownAZ size={sz} />} label={t('cmd.sortAsc')} onClick={() => { sortParagraphs(editor, false, LOCALES[app.settings.proofLang]); close() }} />
                  <MenuItem icon={<ArrowUpZA size={sz} />} label={t('cmd.sortDesc')} onClick={() => { sortParagraphs(editor, true, LOCALES[app.settings.proofLang]); close() }} />
                </>
              )}
            </Dropdown>
            <Btn icon={<Pilcrow size={sz} />} tip={t('cmd.showMarks')} active={app.showMarks} onClick={() => app.set({ showMarks: !app.showMarks })} />
          </Row>
          <Row>
            <Btn icon={<AlignLeft size={sz} />} tip={t('cmd.alignLeft')} active={align === 'left'} onClick={() => editor.chain().focus().setTextAlign('left').run()} />
            <Btn icon={<AlignCenter size={sz} />} tip={t('cmd.alignCenter')} active={align === 'center'} onClick={() => editor.chain().focus().setTextAlign('center').run()} />
            <Btn icon={<AlignRight size={sz} />} tip={t('cmd.alignRight')} active={align === 'right'} onClick={() => editor.chain().focus().setTextAlign('right').run()} />
            <Btn icon={<AlignJustify size={sz} />} tip={t('cmd.justify')} active={align === 'justify'} onClick={() => editor.chain().focus().setTextAlign('justify').run()} />
            <Sep />
            <Btn icon={<PilcrowRight size={sz} />} tip={t('cmd.ltr')} active={para.dir === 'ltr'} onClick={() => editor.chain().focus().setParagraphAttr('dir', para.dir === 'ltr' ? null : 'ltr').run()} />
            <Btn icon={<PilcrowLeft size={sz} />} tip={t('cmd.rtl')} active={para.dir === 'rtl'} onClick={() => editor.chain().focus().setParagraphAttr('dir', para.dir === 'rtl' ? null : 'rtl').run()} />
            <Dropdown icon={<MoveVertical size={sz} />} tip={t('cmd.lineSpacing')} width={230}>
              {(close) => (
                <>
                  {['1', '1.15', '1.5', '2', '2.5', '3'].map((v) => (
                    <MenuItem key={v} label={v} active={para.lineHeight === v} onClick={() => { editor.chain().focus().setParagraphAttr('lineHeight', v).run(); close() }} />
                  ))}
                  <MenuSep />
                  <MenuItem label={t('cmd.addSpaceBefore')} onClick={() => { editor.chain().focus().setParagraphAttr('spaceBefore', (para.spaceBefore || 0) + 12).run(); close() }} />
                  <MenuItem label={para.spaceAfter === 0 ? t('cmd.addSpaceAfter') : t('cmd.removeSpaceAfter')} onClick={() => { editor.chain().focus().setParagraphAttr('spaceAfter', para.spaceAfter === 0 ? null : 0).run(); close() }} />
                  <MenuSep />
                  <MenuItem label={t('cmd.paragraphSettings')} onClick={() => { app.openDialog('paragraph'); close() }} />
                </>
              )}
            </Dropdown>
            <Dropdown icon={<PaintBucket size={sz} />} tip={t('cmd.shading')} width={232}>
              {(close) => <ColorGrid colors={PALETTE} close={close} noneLabel={t('cmd.noColor')} onNone={() => editor.chain().focus().setParagraphAttr('shading', null).run()} onPick={(c) => editor.chain().focus().setParagraphAttr('shading', c).run()} />}
            </Dropdown>
            <Dropdown icon={<Square size={sz} />} tip={t('cmd.borders')} width={190}>
              {(close) => (['none', 'box', 'bottom', 'top', 'left'] as const).map((b) => (
                <MenuItem key={b} label={t('border.' + b)} active={(para.border || 'none') === b} onClick={() => { editor.chain().focus().setParagraphAttr('border', b === 'none' ? null : b).run(); close() }} />
              ))}
            </Dropdown>
          </Row>
        </Col>
      </Group>

      <Group label={t('grp.styles')} className="lw-styles-group">
        <div className="lw-style-gallery">
          {STYLE_IDS.slice(0, 7).map((id) => <StyleChip key={id} id={id} active={style === id} editor={editor} />)}
        </div>
        <Dropdown tip={t('grp.styles')} width={260}>
          {(close) => STYLE_IDS.map((id) => (
            <MenuItem key={id} active={style === id} label={<span className={`lw-style-prev s-${id}`}>{t('style.' + id)}</span>} onClick={() => { applyStyle(editor, id); close() }} />
          ))}
        </Dropdown>
      </Group>

      <Group label={t('grp.editing')}>
        <Col>
          <Btn icon={<Search size={sz} />} label={t('cmd.find').replace(/\s*\(.*\)/, '')} tip={t('cmd.find')} showLabel onClick={() => app.openDialog('find', { replace: false })} />
          <Btn icon={<Replace size={sz} />} label={t('cmd.replace').replace(/\s*\(.*\)/, '')} tip={t('cmd.replace')} showLabel onClick={() => app.openDialog('find', { replace: true })} />
          <Btn icon={<TextSelect size={sz} />} label={t('cmd.selectAll').replace(/\s*\(.*\)/, '')} tip={t('cmd.selectAll')} showLabel onClick={() => editor.chain().focus().selectAll().run()} />
        </Col>
        <Col>
          <Btn icon={<Navigation size={sz} />} tip={t('cmd.goto')} onClick={() => app.openDialog('goto')} />
          <Btn icon={<PanelLeft size={sz} className="flip-rtl" />} tip={t('cmd.navPane')} active={app.showNav} onClick={() => app.set({ showNav: !app.showNav })} />
        </Col>
      </Group>
    </>
  )
}

function FontMenu({ current, onPick, close }: { current: string; onPick: (stack: string | null) => void; close: () => void }) {
  const t = useT()
  const app = useApp()
  const [q, setQ] = useState('')
  const ql = q.trim().toLowerCase()
  const match = (f: { name: string }) => !ql || f.name.toLowerCase().includes(ql)
  return (
    <div className="lw-font-list">
      <div className="lw-font-search">
        <Search size={14} />
        <input autoFocus value={q} placeholder={t('font.search')} aria-label={t('font.search')} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { const f = FONTS.find(match); if (f) onPick(f.stack) }
            if (e.key === 'Escape') close()
          }} />
      </div>
      {!ql && (
        <>
          <MenuHead>{t('font.theme')}</MenuHead>
          <MenuItem label={<span style={{ fontFamily: fontStack(app.settings.headingFont) }}>{app.settings.headingFont}</span>} hint={t('font.headings')} onClick={() => onPick(fontStack(app.settings.headingFont))} />
          <MenuItem label={<span style={{ fontFamily: fontStack(app.settings.bodyFont) }}>{app.settings.bodyFont}</span>} hint={t('font.body')} onClick={() => onPick(null)} />
        </>
      )}
      {(['latin', 'multi', 'hebrew', 'arabic'] as const).map((sc) => {
        const list = FONTS.filter((f) => f.script === sc && match(f))
        if (!list.length) return null
        return (
          <div key={sc}>
            <MenuHead>{t('font.' + sc)}</MenuHead>
            {list.map((f) => (
              <MenuItem key={f.name} active={f.name === current} hint={f.google ? t('font.free') : undefined}
                label={<span style={{ fontFamily: f.stack }}>{f.name}{sc === 'hebrew' ? ' · אבג' : sc === 'arabic' ? ' · أبج' : ''}</span>}
                onClick={() => onPick(f.stack)} />
            ))}
          </div>
        )
      })}
      {ql && !FONTS.some(match) && <div className="lw-pop-note">{t('find.none')}</div>}
    </div>
  )
}

function StyleChip({ id, active, editor }: { id: StyleId; active: boolean; editor: Editor }) {
  const t = useT()
  return (
    <button type="button" className={`lw-style-chip ${active ? 'active' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => applyStyle(editor, id)} title={t('style.' + id)}>
      <span className={`lw-style-prev s-${id}`}>AaBb</span>
      <span className="lw-style-name">{t('style.' + id)}</span>
    </button>
  )
}

// ---------------------------------------------------------------- INSERT
const SYMBOLS: Record<string, string[]> = {
  math: '± × ÷ ≠ ≈ ≤ ≥ ∞ √ ∛ ∑ ∏ ∫ ∂ ∆ ∇ ∈ ∉ ⊂ ⊃ ∪ ∩ ∀ ∃ ¬ ∧ ∨ ⇒ ⇔ ∴ ° ′ ″ ‰ ½ ⅓ ¼ ¾ ² ³ ⁿ π'.split(' '),
  greek: 'α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω Α Β Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω'.split(' '),
  special: '© ® ™ § ¶ † ‡ • · … – — ‘ ’ “ ” « » ‹ › ¿ ¡ № ✓ ✗ ★ ☆ ♥ ☎ ✉ ♪ ⌘ ⏎'.split(' '),
  arrows: '← → ↑ ↓ ↔ ↕ ⇐ ⇒ ⇑ ⇓ ⇔ ↖ ↗ ↘ ↙ ↩ ↪ ➔ ➜ ➤'.split(' '),
  currency: '₪ $ € £ ¥ ₹ ₽ ₩ ₺ ¢ ﷼ د.إ ر.س ج.م'.split(' '),
  hebrew: '״ ׳ ־ ׀ ׃ ׆ ְ ֱ ֲ ֳ ִ ֵ ֶ ַ ָ ֹ ֻ ּ ׁ ׂ'.split(' '),
  arabic: '، ؛ ؟ ٪ ٫ ٬ ـ ﷺ ﷻ ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ َ ُ ِ ً ٌ ٍ ْ ّ'.split(' '),
}
export { SYMBOLS }

function InsertTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const [hover, setHover] = useState<[number, number]>([0, 0])
  const locale = LOCALES[app.lang] === 'ar' ? 'ar-u-nu-latn' : LOCALES[app.lang]
  const now = new Date()
  const dateFormats = [
    now.toLocaleDateString(locale),
    now.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' }),
    now.toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    now.toISOString().slice(0, 10),
    now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
    now.toLocaleString(locale),
    ...(app.lang === 'he' ? [now.toLocaleDateString('he-IL-u-ca-hebrew', { year: 'numeric', month: 'long', day: 'numeric' })] : []),
    ...(app.lang === 'ar' ? [now.toLocaleDateString('ar-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })] : []),
  ]
  const pickImage = () => {
    const i = document.createElement('input')
    i.type = 'file'; i.accept = 'image/*'; i.multiple = true
    i.onchange = () => i.files && insertImageFiles(editor, i.files, app.toast, t)
    i.click()
  }
  const pn = app.settings.pageNumbers
  return (
    <>
      <Group label={t('grp.pages')}>
        <Btn big icon={<FileText size={SZ} />} label={t('cmd.cover')} onClick={() => insertCoverPage(editor, t, now.toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' }))} />
        <Col>
          <Btn icon={<FilePlus size={sz} />} label={t('cmd.blankPage')} showLabel onClick={() => editor.chain().focus().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }, { type: 'pageBreak' }, { type: 'paragraph' }]).run()} />
          <Btn icon={<SeparatorHorizontal size={sz} />} label={t('cmd.pageBreak').replace(/\s*\(.*\)/, '')} tip={t('cmd.pageBreak')} showLabel onClick={() => editor.chain().focus().setPageBreak().run()} />
        </Col>
      </Group>
      <Group label={t('grp.tables')}>
        <Dropdown big icon={<Table size={SZ} />} label={t('cmd.table')} width={244}>
          {(close) => (
            <div className="lw-grid-picker">
              <div className="lw-grid-title">{hover[0] ? t('table.grid', { c: hover[1], r: hover[0] }) : t('cmd.insertTable')}</div>
              <div className="lw-grid" onMouseLeave={() => setHover([0, 0])} dir="ltr">
                {Array.from({ length: 8 }, (_, r) => Array.from({ length: 10 }, (_, c) => (
                  <span key={`${r}-${c}`} className={r < hover[0] && c < hover[1] ? 'on' : ''} onMouseEnter={() => setHover([r + 1, c + 1])}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => { editor.chain().focus().insertTable({ rows: r + 1, cols: c + 1, withHeaderRow: true }).run(); close() }} />
                )))}
              </div>
              <MenuSep />
              <MenuItem icon={<Table size={sz} />} label={t('cmd.insertTable')} onClick={() => { app.openDialog('table'); close() }} />
              <MenuItem icon={<Rows3 size={sz} />} label={t('cmd.textToTable')} onClick={() => { textToTable(editor); close() }} />
            </div>
          )}
        </Dropdown>
      </Group>
      <Group label={t('grp.illustrations')}>
        <Btn big icon={<ImageIcon size={SZ} />} label={t('cmd.picture')} onClick={pickImage} />
        <Btn big icon={<Minus size={SZ} />} label={t('cmd.hr')} onClick={() => editor.chain().focus().setHorizontalRule().run()} />
      </Group>
      <Group label={t('grp.links')}>
        <Btn big icon={<Link size={SZ} />} label={t('cmd.link').replace(/\s*\(.*\)/, '')} tip={t('cmd.link')} onClick={() => app.openDialog('link')} />
        <Btn big icon={<Unlink size={SZ} />} label={t('cmd.unlink')} disabled={!editor.isActive('link')} onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()} />
      </Group>
      <Group label={t('grp.headerFooter')}>
        <Btn big icon={<PanelTop size={SZ} />} label={t('cmd.header')} onClick={() => app.openDialog('headerFooter', 'header')} />
        <Btn big icon={<PanelBottom size={SZ} />} label={t('cmd.footer')} onClick={() => app.openDialog('headerFooter', 'footer')} />
        <Dropdown big icon={<Hash size={SZ} />} label={t('cmd.pageNumber')} width={240}>
          {(close) => (
            <>
              {(['header', 'footer'] as const).map((p) => (['left', 'center', 'right'] as const).map((a) => (
                <MenuItem key={p + a} active={pn.position === p && pn.align === a} label={`${t('pn.' + p)} · ${t('lbl.' + (a === 'center' ? 'center' : a))}`}
                  onClick={() => { app.setSettings({ pageNumbers: { ...pn, position: p, align: a } }); close() }} />
              )))}
              <MenuSep />
              {(['n', 'page-n', 'n-of-N'] as const).map((f) => (
                <MenuItem key={f} active={pn.format === f} label={t(f === 'n' ? 'pn.fmt.n' : f === 'page-n' ? 'pn.fmt.page' : 'pn.fmt.of')} onClick={() => { app.setSettings({ pageNumbers: { ...pn, format: f, position: pn.position === 'none' ? 'footer' : pn.position } }); close() }} />
              ))}
              <MenuSep />
              <MenuItem icon={<Trash2 size={sz} />} label={t('pn.remove')} onClick={() => { app.setSettings({ pageNumbers: { ...pn, position: 'none' } }); close() }} />
            </>
          )}
        </Dropdown>
      </Group>
      <Group label={t('grp.text')}>
        <Dropdown big icon={<CalendarClock size={SZ} />} label={t('cmd.dateTime')} width={300}>
          {(close) => dateFormats.map((d, i) => <MenuItem key={i} label={<span dir="auto">{d}</span>} onClick={() => { editor.chain().focus().insertContent(d).run(); close() }} />)}
        </Dropdown>
      </Group>
      <Group label={t('grp.symbols')}>
        <Dropdown big icon={<Omega size={SZ} />} label={t('cmd.symbol')} width={300}>
          {(close) => (
            <div className="lw-sym-quick">
              <div className="lw-sym-grid">
                {[...SYMBOLS.math.slice(0, 10), ...SYMBOLS.special.slice(0, 6), ...SYMBOLS.currency.slice(0, 4)].map((s) => (
                  <button type="button" key={s} onMouseDown={(e) => e.preventDefault()} onClick={() => { editor.chain().focus().insertContent(s).run(); close() }}>{s}</button>
                ))}
              </div>
              <MenuSep />
              <MenuItem icon={<Omega size={sz} />} label={t('more')} onClick={() => { app.openDialog('symbol'); close() }} />
            </div>
          )}
        </Dropdown>
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- DESIGN
function DesignTab() {
  const t = useT()
  const app = useApp()
  const s = app.settings
  return (
    <>
      <Group label={t('grp.themes')}>
        <div className="lw-theme-gallery">
          {THEMES.map((th) => (
            <button type="button" key={th.id} className={`lw-theme-card ${s.themeId === th.id ? 'active' : ''}`} onMouseDown={(e) => e.preventDefault()}
              onClick={() => app.setSettings({ themeId: th.id, bodyFont: th.body, headingFont: th.heading, headingColor: th.color })} title={t('theme.' + th.id)}>
              <span className="tc-h" style={{ fontFamily: fontStack(th.heading), color: th.color }}>{th.id === 'frank' || th.id === 'heebo' ? 'כותרת' : th.id === 'naskh' || th.id === 'amiri' ? 'عنوان' : 'Title'}</span>
              <span className="tc-b" style={{ fontFamily: fontStack(th.body) }}>{th.id === 'frank' || th.id === 'heebo' ? 'טקסט גוף' : th.id === 'naskh' || th.id === 'amiri' ? 'نص المتن' : 'Body text'}</span>
              <span className="tc-n">{t('theme.' + th.id)}</span>
            </button>
          ))}
        </div>
        <Col>
          <Dropdown icon={<Palette size={sz} />} label={t('cmd.colors')} showLabel width={232}>
            {(close) => <ColorGrid colors={[HEADING_COLORS]} close={close} onPick={(c) => app.setSettings({ headingColor: c })} />}
          </Dropdown>
          <Dropdown icon={<Type size={sz} />} label={t('cmd.fonts')} showLabel width={280}>
            {(close) => THEMES.map((th) => (
              <MenuItem key={th.id} active={s.headingFont === th.heading && s.bodyFont === th.body}
                label={<span><b style={{ fontFamily: fontStack(th.heading) }}>{th.heading}</b> / <span style={{ fontFamily: fontStack(th.body) }}>{th.body}</span></span>}
                onClick={() => { app.setSettings({ headingFont: th.heading, bodyFont: th.body }); close() }} />
            ))}
          </Dropdown>
          <Dropdown icon={<MoveVertical size={sz} />} label={t('cmd.paraSpacing')} showLabel width={260}>
            {(close) => Object.entries(SPACING_PRESETS).map(([id, v]) => (
              <MenuItem key={id} active={s.spacingPreset === id} label={t('sp.' + id)} hint={`${v.line} · ${v.after}pt`} onClick={() => { app.setSettings({ spacingPreset: id }); close() }} />
            ))}
          </Dropdown>
        </Col>
      </Group>
      <Group label={t('grp.pageBackground')}>
        <Dropdown big icon={<Stamp size={SZ} />} label={t('cmd.watermark')} width={230}>
          {(close) => (
            <>
              {(['confidential', 'draft', 'sample', 'doNotCopy'] as const).map((w) => (
                <MenuItem key={w} active={s.watermark === t('wm.' + w)} label={<span className="lw-wm-prev">{t('wm.' + w)}</span>} onClick={() => { app.setSettings({ watermark: t('wm.' + w) }); close() }} />
              ))}
              <MenuSep />
              <MenuItem label={t('wm.custom')} onClick={() => { app.openDialog('watermark'); close() }} />
              <MenuItem icon={<Trash2 size={sz} />} label={t('wm.none')} onClick={() => { app.setSettings({ watermark: '' }); close() }} />
            </>
          )}
        </Dropdown>
        <Dropdown big icon={<PaintBucket size={SZ} />} label={t('cmd.pageColor')} width={232}>
          {(close) => <ColorGrid colors={[['#ffffff', '#fefce8', '#f0f9ff', '#f0fdf4', '#fdf2f8', '#f5f3ff', '#f8fafc'], ...PALETTE.slice(3)]} close={close} noneLabel={t('cmd.noColor')} onNone={() => app.setSettings({ pageColor: '#ffffff' })} onPick={(c) => app.setSettings({ pageColor: c })} />}
        </Dropdown>
        <Dropdown big icon={<Frame size={SZ} />} label={t('cmd.pageBorders')} width={190}>
          {(close) => (['none', 'thin', 'double', 'thick'] as const).map((b) => (
            <MenuItem key={b} active={s.pageBorder === b} label={t('pb.' + b)} onClick={() => { app.setSettings({ pageBorder: b }); close() }} />
          ))}
        </Dropdown>
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- LAYOUT
function LayoutTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const s = app.settings
  const para = editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')
  const num = (v: any, d = 0) => (v == null || v === '' ? d : Number(v))
  return (
    <>
      <Group label={t('grp.pageSetup')}>
        <Dropdown big icon={<Proportions size={SZ} />} label={t('cmd.margins')} width={260}>
          {(close) => (
            <>
              {Object.entries(MARGIN_PRESETS).map(([id, m]) => (
                <MenuItem key={id} active={JSON.stringify(m) === JSON.stringify(s.margins)} label={t('m.' + id)}
                  hint={`${(m.top / 10).toFixed(2)} / ${(m.left / 10).toFixed(2)} ${t('lbl.cm')}`} onClick={() => { app.setSettings({ margins: { ...m } }); close() }} />
              ))}
              <MenuSep />
              <MenuItem label={t('cmd.customMargins')} onClick={() => { app.openDialog('pageSetup'); close() }} />
            </>
          )}
        </Dropdown>
        <Dropdown big icon={s.orientation === 'portrait' ? <RectangleVertical size={SZ} /> : <RectangleHorizontal size={SZ} />} label={t('cmd.orientation')} width={170}>
          {(close) => (
            <>
              <MenuItem icon={<RectangleVertical size={sz} />} active={s.orientation === 'portrait'} label={t('o.portrait')} onClick={() => { app.setSettings({ orientation: 'portrait' }); close() }} />
              <MenuItem icon={<RectangleHorizontal size={sz} />} active={s.orientation === 'landscape'} label={t('o.landscape')} onClick={() => { app.setSettings({ orientation: 'landscape' }); close() }} />
            </>
          )}
        </Dropdown>
        <Dropdown big icon={<Scaling size={SZ} />} label={t('cmd.size')} width={240}>
          {(close) => (
            <>
              {Object.entries(PAPER_SIZES).map(([name, [w, h]]) => (
                <MenuItem key={name} active={s.paper === name} label={name} hint={`${(w / 10).toFixed(1)} × ${(h / 10).toFixed(1)} ${t('lbl.cm')}`} onClick={() => { app.setSettings({ paper: name, width: w, height: h }); close() }} />
              ))}
              <MenuSep />
              <MenuItem label={t('cmd.customSize')} onClick={() => { app.openDialog('pageSetup'); close() }} />
            </>
          )}
        </Dropdown>
        <Dropdown big icon={<SeparatorHorizontal size={SZ} />} label={t('cmd.breaks')} width={220}>
          {(close) => <MenuItem icon={<SeparatorHorizontal size={sz} />} label={t('cmd.pageBreak')} onClick={() => { editor.chain().focus().setPageBreak().run(); close() }} />}
        </Dropdown>
      </Group>
      <Group label={t('grp.direction')}>
        <Dropdown big icon={s.defaultDir === 'rtl' ? <PilcrowLeft size={SZ} /> : <PilcrowRight size={SZ} />} label={t('cmd.docDirection')} width={200}>
          {(close) => (
            <>
              <MenuItem icon={<PilcrowRight size={sz} />} active={s.defaultDir === 'ltr'} label={t('dir.ltr')} onClick={() => { app.setSettings({ defaultDir: 'ltr' }); close() }} />
              <MenuItem icon={<PilcrowLeft size={sz} />} active={s.defaultDir === 'rtl'} label={t('dir.rtl')} onClick={() => { app.setSettings({ defaultDir: 'rtl' }); close() }} />
            </>
          )}
        </Dropdown>
      </Group>
      <Group label={t('grp.paraLayout')}>
        <div className="lw-num-grid">
          <span className="lw-num-head">{t('cmd.indent')}</span><span className="lw-num-head">{t('cmd.spacing')}</span>
          <label>{t('lbl.start')}<input type="number" step="0.5" min="0" value={(num(para.indent) * 1.27).toFixed(2)} onChange={(e) => editor.chain().setParagraphAttr('indent', Math.max(0, Math.round(Number(e.target.value) / 1.27))).run()} /><small>{t('lbl.cm')}</small></label>
          <label>{t('lbl.before')}<input type="number" step="6" min="0" value={num(para.spaceBefore)} onChange={(e) => editor.chain().setParagraphAttr('spaceBefore', Number(e.target.value) || null).run()} /><small>{t('lbl.pt')}</small></label>
          <label>{t('lbl.end')}<input type="number" step="0.5" min="0" value={num(para.indentEnd)} onChange={(e) => editor.chain().setParagraphAttr('indentEnd', Number(e.target.value) || 0).run()} /><small>{t('lbl.cm')}</small></label>
          <label>{t('lbl.after')}<input type="number" step="6" min="0" value={para.spaceAfter ?? SPACING_PRESETS[s.spacingPreset]?.after ?? 8} onChange={(e) => editor.chain().setParagraphAttr('spaceAfter', Number(e.target.value)).run()} /><small>{t('lbl.pt')}</small></label>
        </div>
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- REFERENCES
function ReferencesTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  return (
    <Group label={t('grp.toc')}>
      <Btn big icon={<TableOfContents size={SZ} className="flip-rtl" />} label={t('cmd.toc')} onClick={() => {
        const hasH = editor.state.doc.textContent && (() => { let f = false; editor.state.doc.descendants((n) => { if (n.type.name === 'heading' && n.attrs.level <= 3) f = true; return !f }); return f })()
        if (!hasH) { app.toast(t('toc.noHeadings')); return }
        insertToc(editor, t('toc.title')); app.toast(t('toc.inserted'), 'success')
      }} />
      <Col>
        <Btn icon={<RefreshCw size={sz} />} label={t('cmd.updateToc')} showLabel onClick={() => app.toast(updateToc(editor) ? t('toc.updated') : t('toc.none'), 'info')} />
        <Btn icon={<Trash2 size={sz} />} label={t('cmd.removeToc')} showLabel onClick={() => { if (!removeToc(editor)) app.toast(t('toc.none')) }} />
      </Col>
    </Group>
  )
}

// ---------------------------------------------------------------- REVIEW
function ReviewTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const st = stats(editor)
  const setLang = (l: Lang) => app.setSettings({ proofLang: l })
  return (
    <>
      <Group label={t('grp.proofing')}>
        <Btn big icon={<SpellCheck size={SZ} />} label={t('cmd.spelling')} tip={t('tip.spelling')} active={app.spellcheck}
          onClick={() => { const on = !app.spellcheck; app.set({ spellcheck: on }); app.toast(on ? t('spell.on', { lang: t('lang.' + app.settings.proofLang) }) : t('spell.off')) }} />
        <Btn big icon={<Calculator size={SZ} />} label={t('cmd.wordCount')} onClick={() => app.openDialog('wordCount')} />
      </Group>
      <Group label={t('grp.statistics')}>
        <div className="lw-stat-box">
          <div><b>{st.words.toLocaleString()}</b> {t('wc.words')}</div>
          <div><b>{st.chars.toLocaleString()}</b> {t('wc.chars')}</div>
          <div><Clock size={12} /> {t('wc.minutes', { n: st.readingMinutes })}</div>
        </div>
      </Group>
      <Group label={t('grp.language')}>
        <Dropdown big icon={<Languages size={SZ} />} label={t('cmd.proofLang')} width={180}>
          {(close) => (['en', 'he', 'ar'] as Lang[]).map((l) => <MenuItem key={l} active={app.settings.proofLang === l} label={t('lang.' + l)} onClick={() => { setLang(l); close() }} />)}
        </Dropdown>
      </Group>
      <Group label={t('grp.ai')}>
        <Btn big icon={<Sparkles size={SZ} />} label={t('cmd.aiPanel')} active={app.showAI} onClick={() => app.set({ showAI: !app.showAI })} />
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- VIEW
function ViewTab() {
  const t = useT()
  const app = useApp()
  const goFull = async () => {
    try { await document.documentElement.requestFullscreen(); app.set({ focusMode: true }) } catch { app.set({ focusMode: true }); app.toast(t('msg.fullscreenBlocked')) }
  }
  return (
    <>
      <Group label={t('grp.views')}>
        <Btn big icon={<BookOpen size={SZ} />} label={t('cmd.readMode')} active={app.view === 'read'} onClick={() => app.set({ view: 'read' })} />
        <Btn big icon={<FileText size={SZ} />} label={t('cmd.printLayout')} active={app.view === 'print'} onClick={() => app.set({ view: 'print' })} />
        <Btn big icon={<Globe size={SZ} />} label={t('cmd.webLayout')} active={app.view === 'web'} onClick={() => app.set({ view: 'web' })} />
      </Group>
      <Group label={t('grp.show')}>
        <Col>
          <Btn icon={<RulerIcon size={sz} />} label={t('cmd.ruler')} showLabel active={app.showRuler} onClick={() => app.set({ showRuler: !app.showRuler })} />
          <Btn icon={<PanelLeft size={sz} className="flip-rtl" />} label={t('cmd.navPane')} showLabel active={app.showNav} onClick={() => app.set({ showNav: !app.showNav })} />
          <Btn icon={<Pilcrow size={sz} />} label={t('cmd.showMarks').replace(/ ¶.*/, '')} showLabel active={app.showMarks} onClick={() => app.set({ showMarks: !app.showMarks })} />
        </Col>
      </Group>
      <Group label={t('grp.zoom')}>
        <Btn big icon={<ZoomIn size={SZ} />} label={t('cmd.zoomIn')} onClick={() => setZoom(app.zoom + 0.1)} />
        <Btn big icon={<ZoomOut size={SZ} />} label={t('cmd.zoomOut')} onClick={() => setZoom(app.zoom - 0.1)} />
        <Col>
          <Btn icon={<ScanText size={sz} />} label={t('cmd.zoom100')} showLabel onClick={() => setZoom(1)} />
          <Btn icon={<RectangleVertical size={sz} />} label={t('cmd.onePage')} showLabel active={app.zoomMode === 'onePage'} onClick={() => fitZoom('onePage')} />
          <Btn icon={<Maximize size={sz} />} label={t('cmd.pageWidth')} showLabel active={app.zoomMode === 'pageWidth'} onClick={() => fitZoom('pageWidth')} />
        </Col>
      </Group>
      <Group label={t('grp.workspace')}>
        <Btn big icon={app.theme === 'dark' ? <Sun size={SZ} /> : <Moon size={SZ} />} label={t('cmd.darkMode')} active={app.theme === 'dark'} onClick={() => app.set({ theme: app.theme === 'dark' ? 'light' : 'dark' })} />
        <Btn big icon={<Focus size={SZ} />} label={t('cmd.focus')} active={app.focusMode} onClick={() => app.set({ focusMode: !app.focusMode })} />
        <Btn big icon={<Maximize size={SZ} />} label={t('cmd.fullscreen')} onClick={goFull} />
        <Btn big icon={<Printer size={SZ} />} label={t('file.print')} onClick={printDocument} />
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- TABLE (contextual)
function TableTab({ editor }: { editor: Editor }) {
  const t = useT()
  const app = useApp()
  const locale = LOCALES[app.settings.proofLang]
  const tStyle = editor.getAttributes('table').tableStyle || 'grid'
  const c = () => editor.chain().focus()
  return (
    <>
      <Group label={t('grp.tableStyle')}>
        <div className="lw-tstyles">
          {(['grid', 'blue', 'striped', 'minimal', 'plain'] as const).map((s) => (
            <button type="button" key={s} className={`lw-tstyle ts-${s} ${tStyle === s ? 'active' : ''}`} title={t('tbl.style.' + s)} onMouseDown={(e) => e.preventDefault()} onClick={() => c().updateAttributes('table', { tableStyle: s }).run()}>
              <i /><i /><i /><i /><i /><i /><i /><i /><i />
            </button>
          ))}
        </div>
        <Col>
          <Btn icon={<PanelTop size={sz} />} label={t('tbl.headerRow')} showLabel active={editor.isActive('tableHeader')} onClick={() => c().toggleHeaderRow().run()} />
          <Dropdown icon={<PaintBucket size={sz} />} label={t('tbl.shading')} showLabel width={232}>
            {(close) => <ColorGrid colors={PALETTE} close={close} noneLabel={t('cmd.noColor')} onNone={() => c().setCellAttribute('backgroundColor', null).run()} onPick={(col) => c().setCellAttribute('backgroundColor', col).run()} />}
          </Dropdown>
        </Col>
      </Group>
      <Group label={t('grp.rowsCols')}>
        <Col>
          <Btn icon={<BetweenHorizontalStart size={sz} />} label={t('tbl.insAbove')} showLabel onClick={() => c().addRowBefore().run()} />
          <Btn icon={<BetweenHorizontalEnd size={sz} />} label={t('tbl.insBelow')} showLabel onClick={() => c().addRowAfter().run()} />
        </Col>
        <Col>
          <Btn icon={<BetweenVerticalStart size={sz} />} label={app.settings.defaultDir === 'rtl' ? t('tbl.insRight') : t('tbl.insLeft')} showLabel onClick={() => c().addColumnBefore().run()} />
          <Btn icon={<BetweenVerticalEnd size={sz} />} label={app.settings.defaultDir === 'rtl' ? t('tbl.insLeft') : t('tbl.insRight')} showLabel onClick={() => c().addColumnAfter().run()} />
        </Col>
        <Col>
          <Btn icon={<Trash2 size={sz} />} label={t('tbl.delRow')} showLabel onClick={() => c().deleteRow().run()} />
          <Btn icon={<Trash2 size={sz} />} label={t('tbl.delCol')} showLabel onClick={() => c().deleteColumn().run()} />
          <Btn icon={<Trash2 size={sz} />} label={t('tbl.delTable')} showLabel onClick={() => c().deleteTable().run()} />
        </Col>
      </Group>
      <Group label={t('grp.merge')}>
        <Btn big icon={<TableCellsMerge size={SZ} />} label={t('tbl.merge')} disabled={!editor.can().mergeCells()} onClick={() => c().mergeCells().run()} />
        <Btn big icon={<TableCellsSplit size={SZ} />} label={t('tbl.split')} disabled={!editor.can().splitCell()} onClick={() => c().splitCell().run()} />
      </Group>
      <Group label={t('tbl.valign')}>
        <Btn icon={<AlignVerticalJustifyStart size={sz} />} tip={t('tbl.top')} onClick={() => c().setCellAttribute('verticalAlign', 'top').run()} />
        <Btn icon={<AlignVerticalJustifyCenter size={sz} />} tip={t('tbl.middle')} onClick={() => c().setCellAttribute('verticalAlign', 'middle').run()} />
        <Btn icon={<AlignVerticalJustifyEnd size={sz} />} tip={t('tbl.bottom')} onClick={() => c().setCellAttribute('verticalAlign', 'bottom').run()} />
      </Group>
      <Group label={t('grp.data')}>
        <Col>
          <Btn icon={<ArrowDownAZ size={sz} />} label={t('tbl.sortAsc')} showLabel onClick={() => sortTable(editor, false, locale)} />
          <Btn icon={<ArrowUpZA size={sz} />} label={t('tbl.sortDesc')} showLabel onClick={() => sortTable(editor, true, locale)} />
          <Btn icon={<FileText size={sz} />} label={t('tbl.toText')} showLabel onClick={() => tableToText(editor)} />
        </Col>
      </Group>
    </>
  )
}

// ---------------------------------------------------------------- PICTURE (contextual)
function PictureTab({ editor }: { editor: Editor }) {
  const t = useT()
  const a = editor.getAttributes('image')
  const up = (p: Record<string, any>) => editor.chain().focus().updateAttributes('image', p).run()
  return (
    <>
      <Group label={t('grp.size')}>
        <Col>
          <label className="lw-inline-field">{t('pic.width')}<input type="number" min="24" max="2000" value={a.width || ''} placeholder="auto" onChange={(e) => up({ width: Number(e.target.value) || null })} /></label>
          <Row>{[25, 50, 75, 100].map((p) => <Btn key={p} label={p + '%'} showLabel onClick={() => {
            const col = document.querySelector('.lw-doc.ProseMirror') as HTMLElement | null
            up({ width: Math.round(((col?.clientWidth || 600) * p) / 100) })
          }} />)}</Row>
          <Btn label={t('pic.reset')} showLabel onClick={() => up({ width: null, rotate: 0, opacity: 1 })} />
        </Col>
      </Group>
      <Group label={t('grp.arrange')}>
        <Dropdown big icon={<WrapText size={SZ} />} label={t('pic.wrap')} width={230}>
          {(close) => (
            <>
              <MenuItem active={a.wrap === 'none'} label={t('pic.inline')} onClick={() => { up({ wrap: 'none' }); close() }} />
              <MenuItem active={a.wrap === 'left'} label={t('pic.wrapLeft')} onClick={() => { up({ wrap: 'left' }); close() }} />
              <MenuItem active={a.wrap === 'right'} label={t('pic.wrapRight')} onClick={() => { up({ wrap: 'right' }); close() }} />
            </>
          )}
        </Dropdown>
        <Col>
          <Row>
            <Btn icon={<AlignLeft size={sz} />} tip={t('lbl.left')} active={a.align === 'left'} onClick={() => up({ align: 'left', wrap: 'none' })} />
            <Btn icon={<AlignCenter size={sz} />} tip={t('lbl.center')} active={a.align === 'center'} onClick={() => up({ align: 'center', wrap: 'none' })} />
            <Btn icon={<AlignRight size={sz} />} tip={t('lbl.right')} active={a.align === 'right'} onClick={() => up({ align: 'right', wrap: 'none' })} />
          </Row>
          <Btn icon={<RotateCw size={sz} />} label={t('pic.rotate')} showLabel onClick={() => up({ rotate: ((a.rotate || 0) + 90) % 360 })} />
        </Col>
      </Group>
      <Group label={t('grp.picStyle')}>
        <Btn big icon={<Square size={SZ} />} label={t('pic.border')} active={!!a.border} onClick={() => up({ border: !a.border })} />
        <Col>
          <label className="lw-inline-field"><Blend size={sz} /> {t('pic.transparency')}
            <input type="range" min="0" max="90" step="10" value={Math.round((1 - (a.opacity ?? 1)) * 100)} onChange={(e) => up({ opacity: 1 - Number(e.target.value) / 100 })} />
          </label>
          <label className="lw-inline-field">{t('pic.alt')}<input type="text" value={a.alt || ''} placeholder={t('pic.altPrompt')} onChange={(e) => up({ alt: e.target.value })} /></label>
          <Btn icon={<Trash2 size={sz} />} label={t('pic.delete')} showLabel onClick={() => editor.chain().focus().deleteSelection().run()} />
        </Col>
      </Group>
    </>
  )
}
