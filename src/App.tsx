import { useEffect, useMemo, useRef, useState } from 'react'
import { useEditor } from '@tiptap/react'
import { DOMSerializer } from '@tiptap/pm/model'
import { useApp } from './state/store'
import { pageDims } from './state/types'
import { GOOGLE_FONT_URLS, FONT_SIZES } from './state/fonts'
import { buildExtensions } from './editor/extensions'
import { paginationConfig } from './editor/pagination'
import { setEditor, setLayout, applyFormat, scrollToHeading } from './editor/commands'
import { docCss } from './editor/docStyles'
import { isRtlLang, tNow, useT } from './i18n'
import { Ribbon, insertImageFiles } from './ui/Ribbon'
import { Workspace } from './ui/Workspace'
import { TitleBar, StatusBar, NavPane, FocusExit } from './ui/Chrome'
import { Backstage, StartScreen, Splash } from './ui/Backstage'
import { Dialogs, ConfirmDialog } from './ui/Dialogs'
import { Toasts, ContextMenu, AIPanel } from './ui/Overlays'
import { saveToLibrary, writeRecovery, pickFile, printDocument, newDocument, openFile, loadContent, recoverOnStart, fitZoom } from './actions'
import type { LWDocument } from './state/types'
import { uid } from './state/types'

export default function App() {
  const app = useApp()
  const t = useT()
  const [recovery, setRecovery] = useState<LWDocument | null>(null)

  const editor = useEditor({
    extensions: buildExtensions(() => tNow('doc.placeholder')),
    content: '<p></p>',
    editorProps: {
      attributes: { class: 'lw-doc', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (view, event) => {
        const files = [...(event.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'))
        if (files.length && editorRef.current) { insertImageFiles(editorRef.current, files, useApp.getState().toast, tNow); return true }
        if (useApp.getState().pastePlainOnce) {
          const text = event.clipboardData?.getData('text/plain') || ''
          useApp.getState().set({ pastePlainOnce: false })
          const lines = text.replace(/\r\n?/g, '\n').split('\n')
          if (lines.length === 1) view.dispatch(view.state.tr.insertText(text))
          else editorRef.current?.chain().insertContent(lines.map((l) => ({ type: 'paragraph', content: l ? [{ type: 'text', text: l }] : [] }))).run()
          return true
        }
        return false
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false
        const files = [...(event.dataTransfer?.files || [])]
        if (!files.length) return false
        const imgs = files.filter((f) => f.type.startsWith('image/'))
        if (imgs.length && editorRef.current) {
          const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })
          if (pos) editorRef.current.commands.setTextSelection(pos.pos)
          insertImageFiles(editorRef.current, imgs, useApp.getState().toast, tNow)
          event.preventDefault()
          return true
        }
        openFile(files[0]); event.preventDefault(); return true
      },
    },
    onUpdate: () => { if (!useApp.getState().dirty) useApp.getState().set({ dirty: true }) },
  })
  const editorRef = useRef(editor)
  editorRef.current = editor

  useEffect(() => {
    setEditor(editor)
    paginationConfig.onLayout = (info) => {
      setLayout(info)
      const st = useApp.getState()
      if (st.pageCount !== info.pages) st.set({ pageCount: info.pages, currentPage: Math.min(st.currentPage, info.pages) })
    }
    ;(window as any).lwEditor = editor // handy for automation & debugging
    ;(window as any).lwApp = useApp
    return () => setEditor(null)
  }, [editor])

  // Splash -> start screen
  useEffect(() => {
    recoverOnStart().then(setRecovery)
    const id = setTimeout(() => useApp.getState().set({ screen: 'start' }), 1700)
    return () => clearTimeout(id)
  }, [])

  // Interface language & theme on the root element: full RTL mirroring for Hebrew/Arabic.
  useEffect(() => {
    const root = document.documentElement
    root.lang = app.lang
    root.dir = isRtlLang(app.lang) ? 'rtl' : 'ltr'
    root.dataset.theme = app.theme
    document.title = `${app.title || t('doc.untitled')} - ${t('app.name')}`
  }, [app.lang, app.theme, app.title, t])

  // Document root: direction, proofing language and spell-checking are independent of the UI language.
  useEffect(() => {
    const dom = editor?.view?.dom
    if (!dom) return
    dom.setAttribute('dir', app.settings.defaultDir)
    dom.setAttribute('lang', app.settings.proofLang)
    dom.setAttribute('spellcheck', String(app.spellcheck))
    dom.setAttribute('aria-label', app.title || t('doc.untitled'))
  }, [editor, app.settings.defaultDir, app.settings.proofLang, app.spellcheck, app.title, t])

  // AutoSave + recovery snapshot
  useEffect(() => {
    let timer: any
    const unsub = useApp.subscribe((s, prev) => {
      if (s.dirty && (!prev.dirty || s.settings !== prev.settings || s.title !== prev.title)) schedule()
    })
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const s = useApp.getState()
        if (s.screen !== 'editor') return
        writeRecovery()
        if (s.autosave && s.dirty) saveToLibrary(true, false)
      }, 1500)
    }
    const onUpd = () => schedule()
    editor?.on('update', onUpd)
    const before = () => writeRecovery()
    window.addEventListener('beforeunload', before)
    return () => { unsub(); editor?.off('update', onUpd); clearTimeout(timer); window.removeEventListener('beforeunload', before) }
  }, [editor])

  // Clipboard history + format painter
  useEffect(() => {
    if (!editor) return
    const dom = editor.view.dom
    const onCopy = () => {
      const sel = editor.state.selection
      if (sel.empty) return
      const div = document.createElement('div')
      div.appendChild(DOMSerializer.fromSchema(editor.schema).serializeFragment(sel.content().content))
      const text = editor.state.doc.textBetween(sel.from, sel.to, '\n', ' ')
      const s = useApp.getState()
      s.set({ clipboard: [{ id: uid(), text, html: div.innerHTML }, ...s.clipboard.filter((c) => c.text !== text)].slice(0, 12) })
    }
    const onUp = () => {
      const p = useApp.getState().painter
      if (p && !editor.state.selection.empty) { applyFormat(editor, p); useApp.getState().set({ painter: null }) }
    }
    const onTocClick = (e: MouseEvent) => {
      const item = (e.target as HTMLElement).closest('.lw-toc-item') as HTMLElement | null
      if (item) scrollToHeading(editor, Number(item.dataset.index))
    }
    dom.addEventListener('copy', onCopy)
    dom.addEventListener('cut', onCopy)
    dom.addEventListener('mouseup', onUp)
    dom.addEventListener('click', onTocClick)
    return () => { dom.removeEventListener('copy', onCopy); dom.removeEventListener('cut', onCopy); dom.removeEventListener('mouseup', onUp); dom.removeEventListener('click', onTocClick) }
  }, [editor])

  // Global keyboard shortcuts
  useEffect(() => {
    if (!editor) return
    let shiftCombo: { code: string; clean: boolean } | null = null
    const down = (e: KeyboardEvent) => {
      const s = useApp.getState()
      const mod = e.ctrlKey || e.metaKey
      if ((e.key === 'Shift') && mod && !e.altKey) { shiftCombo = { code: e.code, clean: true }; return }
      if (shiftCombo) shiftCombo.clean = false
      if (e.key === 'F1') { e.preventDefault(); s.openDialog('shortcuts'); return }
      if (!mod) return
      const k = e.key.toLowerCase()
      const inEditor = editor.view.hasFocus()
      const step = (dir: 1 | -1) => {
        const cur = parseFloat(editor.getAttributes('textStyle').fontSize || '') || s.settings.fontSize
        const n = dir > 0 ? FONT_SIZES.find((x) => x > cur) ?? cur + 10 : [...FONT_SIZES].reverse().find((x) => x < cur) ?? Math.max(1, cur - 1)
        editor.chain().focus().setFontSize(`${n}pt`).run()
      }
      let handled = true
      if (k === 's' && !e.shiftKey) saveToLibrary()
      else if (k === 'o') pickFile()
      else if (k === 'p') printDocument()
      else if (k === 'n' && e.altKey) newDocument()
      else if (k === 'f' && !e.shiftKey) s.openDialog('find', { replace: false })
      else if (k === 'h') s.openDialog('find', { replace: true })
      else if (k === 'g') s.openDialog('goto')
      else if (k === 'k') s.openDialog('link')
      else if (e.key === ']' || e.code === 'BracketRight') step(1)
      else if (e.key === '[' || e.code === 'BracketLeft') step(-1)
      else if (inEditor && !e.shiftKey && !e.altKey && ['l', 'e', 'r', 'j'].includes(k)) editor.chain().focus().setTextAlign({ l: 'left', e: 'center', r: 'right', j: 'justify' }[k]!).run()
      else if (inEditor && e.key === '=' && !e.shiftKey) editor.chain().focus().toggleSubscript().run()
      else if (inEditor && (e.key === '+' || (e.key === '=' && e.shiftKey))) editor.chain().focus().toggleSuperscript().run()
      else handled = false
      if (handled) { e.preventDefault(); e.stopPropagation() }
    }
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Shift' && shiftCombo && shiftCombo.clean && shiftCombo.code === e.code && editor.view.hasFocus()) {
        editor.chain().focus().setParagraphAttr('dir', e.code === 'ShiftRight' ? 'rtl' : 'ltr').run()
      }
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Meta') shiftCombo = null
    }
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    return () => { window.removeEventListener('keydown', down, true); window.removeEventListener('keyup', up, true) }
  }, [editor])

  // Desktop app: files opened from the OS (double-click, "Open with", drag onto the dock icon).
  useEffect(() => {
    const d = (window as any).lwDesktop
    if (!d?.onOpenFile) return
    return d.onOpenFile(({ name, data }: { name: string; data: Uint8Array }) => {
      useApp.getState().set({ screen: 'editor' })
      openFile(new File([data as BlobPart], name))
    })
  }, [])

  // Re-fit zoom when the window resizes in a fit mode.
  useEffect(() => {
    const r = () => { const m = useApp.getState().zoomMode; if (m !== 'custom') fitZoom(m) }
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [])

  // Files dropped anywhere (start screen, backstage)
  useEffect(() => {
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
    const drop = (e: DragEvent) => {
      if ((e.target as HTMLElement).closest?.('.ProseMirror')) return
      const f = e.dataTransfer?.files?.[0]
      if (f) { e.preventDefault(); openFile(f) }
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('drop', drop) }
  }, [])

  const css = useMemo(() => docCss(app.settings), [app.settings])
  const { wmm, hmm } = pageDims(app.settings)

  return (
    <div className={`lw-app ${app.focusMode ? 'focus' : ''} ${app.view === 'read' ? 'reading' : ''} ${app.printing ? 'printing' : ''}`}>
      {GOOGLE_FONT_URLS.map((u) => <link key={u} rel="stylesheet" href={u} />)}
      <style>{css}</style>
      {app.printing && <style>{`@page{size:${wmm}mm ${hmm}mm;margin:0}`}</style>}
      {editor && (
        <>
          {!app.focusMode && app.view !== 'read' && <TitleBar editor={editor} />}
          {!app.focusMode && app.view !== 'read' && <Ribbon editor={editor} />}
          <div className="lw-body">
            {app.showNav && app.view !== 'read' && <NavPane editor={editor} />}
            <Workspace editor={editor} />
            {app.showAI && app.view !== 'read' && <AIPanel editor={editor} />}
            {app.dialog === 'find' && <Dialogs editor={editor} />}
          </div>
          {!app.focusMode && <StatusBar editor={editor} />}
          <FocusExit />
          {app.dialog && app.dialog !== 'find' && <Dialogs editor={editor} />}
          <ContextMenu editor={editor} />
          {app.backstage && <Backstage />}
        </>
      )}
      {app.screen === 'start' && (
        <StartScreen recovery={recovery} onRecover={() => {
          const r = recovery!
          loadContent({ id: r.id, title: r.title, settings: r.settings, json: r.content, created: r.created })
          useApp.getState().set({ dirty: true })
          useApp.getState().toast(t('msg.recovered'), 'success')
        }} />
      )}
      {app.screen === 'splash' && <Splash />}
      <ConfirmDialog />
      <Toasts />
    </div>
  )
}
