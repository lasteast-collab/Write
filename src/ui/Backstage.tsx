import { useEffect, useState } from 'react'
import {
  ArrowLeft, Home, FilePlus2, FolderOpen, Save, Copy, FileDown, Printer, Info, Settings2, HelpCircle, X, Trash2, FileText, FileCode2,
  FileType2, File as FileIcon, History, Keyboard, RotateCcw, MonitorDown,
} from 'lucide-react'
import { useApp } from '../state/store'
import { useT, LOCALES } from '../i18n'
import { library } from '../io/storage'
import type { DocMeta } from '../io/storage'
import { TEMPLATES } from '../templates'
import type { Template } from '../templates'
import { newDocument, openDocumentFromLibrary, pickFile, saveToLibrary, exportAs, printDocument, loadContent, currentDocument } from '../actions'
import type { ExportKind } from '../actions'
import { getEditor, stats } from '../editor/commands'
import emblem from '../assets/emblem-256.png'
import { inFrame } from '../io/download'

export const DOWNLOAD_URL = 'https://lasteast-write.netlify.app/download/'
const isDesktop = () => !!(window as any).lwDesktop

export function DesktopLink() {
  const t = useT()
  if (isDesktop()) return null
  return (
    <a className="lw-desktop-link" href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">
      <MonitorDown size={16} /> {t('start.desktop')}
    </a>
  )
}

export function TemplateThumb({ tpl, onClick }: { tpl: Template; onClick: () => void }) {
  const t = useT()
  const rtl = tpl.lang !== 'en'
  return (
    <button type="button" className="lw-tpl" onClick={onClick}>
      <div className="lw-tpl-page" dir={rtl ? 'rtl' : 'ltr'} style={{ ['--acc' as any]: tpl.accent }}>
        {tpl.id === 'blank' ? <FilePlus2 size={30} className="lw-tpl-plus" /> : (
          <div className="lw-tpl-mini" dangerouslySetInnerHTML={{ __html: tpl.html.replace(/<table[\s\S]*?<\/table>/g, '<div class="mini-tbl"></div>').slice(0, 900) }} />
        )}
      </div>
      <span className="lw-tpl-name" dir="auto">{t(tpl.key)}</span>
    </button>
  )
}

export function TemplateGallery({ limit }: { limit?: number }) {
  const t = useT()
  const app = useApp()
  const [cat, setCat] = useState<'all' | 'en' | 'he' | 'ar'>('all')
  const list = TEMPLATES.filter((x) => cat === 'all' || x.cat === cat || x.id === 'blank')
  return (
    <div>
      <div className="lw-seg small">
        {(['all', 'en', 'he', 'ar'] as const).map((c) => <button type="button" key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{t('tpl.cat.' + c)}</button>)}
      </div>
      <div className="lw-tpl-grid">
        {(limit ? list.slice(0, limit) : list).map((tpl) => <TemplateThumb key={tpl.id} tpl={tpl} onClick={() => { newDocument(tpl); app.set({ backstage: null }) }} />)}
      </div>
    </div>
  )
}

export function RecentList({ onOpen }: { onOpen?: () => void }) {
  const t = useT()
  const app = useApp()
  const [items, setItems] = useState<DocMeta[] | null>(null)
  const load = () => library.list().then(setItems).catch(() => setItems([]))
  useEffect(() => { load() }, [])
  const fmt = (d: number) => new Date(d).toLocaleString(LOCALES[app.lang] === 'ar' ? 'ar-u-nu-latn' : LOCALES[app.lang], { dateStyle: 'medium', timeStyle: 'short' })
  if (!items) return null
  if (!items.length) return <p className="lw-muted">{t('file.noRecent')}</p>
  return (
    <div className="lw-recent">
      {items.map((d) => (
        <div key={d.id} className="lw-recent-row">
          <button type="button" className="lw-recent-open" onClick={() => { openDocumentFromLibrary(d.id); onOpen?.() }}>
            <FileText size={20} /><span className="lw-recent-title" dir="auto">{d.title || t('doc.untitled')}</span><span className="lw-recent-date">{fmt(d.modified)}</span>
          </button>
          <button type="button" className="lw-icon-btn" title={t('file.delete')} aria-label={t('file.delete')} onClick={async () => { await library.remove(d.id); app.toast(t('msg.deleted')); load() }}><Trash2 size={14} /></button>
        </div>
      ))}
    </div>
  )
}

const EXPORTS: { kind: ExportKind; icon: any }[] = [
  { kind: 'docx', icon: FileType2 }, { kind: 'pdf', icon: Printer }, { kind: 'html', icon: FileCode2 }, { kind: 'md', icon: FileText },
  { kind: 'txt', icon: FileIcon }, { kind: 'lwrite', icon: Save },
]

export function Backstage() {
  const t = useT()
  const app = useApp()
  const page = app.backstage!
  const go = (p: string) => app.set({ backstage: p })
  const close = () => app.set({ backstage: null })
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  const nav: { id: string; icon: any; label: string; act?: () => void }[] = [
    { id: 'home', icon: Home, label: t('file.home') },
    { id: 'new', icon: FilePlus2, label: t('file.new') },
    { id: 'open', icon: FolderOpen, label: t('file.open') },
    { id: 'info', icon: Info, label: t('file.info') },
    { id: 'save', icon: Save, label: t('file.save'), act: () => { saveToLibrary(); close() } },
    { id: 'saveAs', icon: Copy, label: t('file.saveAs'), act: () => exportAs('lwrite') },
    { id: 'export', icon: FileDown, label: t('file.export') },
    { id: 'print', icon: Printer, label: t('file.print') },
  ]
  return (
    <div className="lw-backstage" role="dialog" aria-label={t('tab.file')}>
      <nav className="lw-bs-nav">
        <button type="button" className="lw-bs-back" onClick={close} aria-label={t('file.back')}><ArrowLeft size={18} className="flip-rtl" /></button>
        {nav.map((n) => (
          <button type="button" key={n.id} className={`lw-bs-item ${page === n.id ? 'on' : ''}`} onClick={() => (n.act ? n.act() : go(n.id))}><n.icon size={17} />{n.label}</button>
        ))}
        <div className="lw-bs-spacer" />
        <button type="button" className="lw-bs-item" onClick={() => { close(); app.openDialog('shortcuts') }}><Keyboard size={17} />{t('set.shortcuts')}</button>
        <button type="button" className={`lw-bs-item ${page === 'about' ? 'on' : ''}`} onClick={() => go('about')}><HelpCircle size={17} />{t('file.about')}</button>
        <button type="button" className="lw-bs-item" onClick={() => { close(); app.openDialog('settings') }}><Settings2 size={17} />{t('file.options')}</button>
      </nav>
      <div className="lw-bs-main">
        <button type="button" className="lw-icon-btn lw-bs-close" onClick={close} aria-label={t('close')}><X size={18} /></button>
        {page === 'home' && (
          <>
            <h1>{t('start.greeting')}</h1>
            <h2>{t('file.new')}</h2>
            <TemplateGallery limit={6} />
            <h2>{t('file.recent')}</h2>
            <RecentList onOpen={close} />
          </>
        )}
        {page === 'new' && (<><h1>{t('file.new')}</h1><TemplateGallery /></>)}
        {page === 'open' && (
          <>
            <h1>{t('file.open')}</h1>
            <button type="button" className="lw-big-action" onClick={pickFile}><FolderOpen size={22} /><div><b>{t('file.browse')}</b><span>{t('file.openHint')}</span></div></button>
            <h2>{t('file.recent')}</h2>
            <RecentList onOpen={close} />
          </>
        )}
        {page === 'info' && <InfoPage />}
        {page === 'export' && (
          <>
            <h1>{t('file.export')}</h1>
            <div className="lw-export-list">
              {EXPORTS.map(({ kind, icon: I }) => (
                <button type="button" key={kind} className="lw-big-action" onClick={() => exportAs(kind)} disabled={kind === 'pdf' && inFrame && !!window.claude}>
                  <I size={22} /><div><b>{t('exp.' + kind)}</b><span>{kind === 'pdf' && inFrame && window.claude ? t('msg.printBlocked') : t('exp.desc.' + kind)}</span></div>
                </button>
              ))}
            </div>
          </>
        )}
        {page === 'print' && (
          <>
            <h1>{t('file.print')}</h1>
            <button type="button" className="lw-big-action primary" onClick={printDocument} disabled={inFrame && !!window.claude}><Printer size={22} /><div><b>{t('file.print')}</b><span>{inFrame && window.claude ? t('msg.printBlocked') : t('exp.desc.pdf')}</span></div></button>
            <div className="lw-print-summary">
              <div><b>{app.settings.paper}</b> · {t(app.settings.orientation === 'portrait' ? 'o.portrait' : 'o.landscape')}</div>
              <div>{t('wc.pages')}: {app.pageCount}</div>
            </div>
          </>
        )}
        {page === 'about' && (
          <div className="lw-about">
            <img src={emblem} alt="" width={120} height={120} />
            <h1>{t('app.name')}</h1>
            <p className="lw-tagline">{t('app.tagline')}</p>
            <p>{t('app.version')}</p>
            <p>{t('about.body')}</p>
            <h3>{t('about.roadmap')}</h3>
            <p className="lw-muted">{t('about.roadmapList')}</p>
            <p className="lw-muted">{t('about.credits')}</p>
            <DesktopLink />
          </div>
        )}
      </div>
    </div>
  )
}

function InfoPage() {
  const t = useT()
  const app = useApp()
  const ed = getEditor()
  const st = ed ? stats(ed) : null
  const [versions, setVersions] = useState<{ vid: number; at: number; doc: any }[]>([])
  useEffect(() => { library.versions(app.docId).then(setVersions).catch(() => {}) }, [app.docId])
  const fmt = (d: number) => new Date(d).toLocaleString(LOCALES[app.lang] === 'ar' ? 'ar-u-nu-latn' : LOCALES[app.lang], { dateStyle: 'medium', timeStyle: 'short' })
  const cur = currentDocument()
  return (
    <>
      <h1>{t('file.info')}</h1>
      <div className="lw-info-grid">
        <section>
          <h2>{t('file.properties')}</h2>
          <label className="lw-field"><span>{t('file.title')}</span><input dir="auto" defaultValue={app.title} placeholder={t('doc.untitled')} onBlur={(e) => app.set({ title: e.target.value.trim(), dirty: true })} /></label>
          <dl className="lw-props">
            <dt>{t('wc.pages')}</dt><dd>{app.pageCount}</dd>
            <dt>{t('wc.words')}</dt><dd>{st?.words}</dd>
            <dt>{t('wc.chars')}</dt><dd>{st?.chars}</dd>
            <dt>{t('file.created')}</dt><dd>{cur && fmt(cur.created)}</dd>
            <dt>{t('file.modified')}</dt><dd>{app.lastSaved ? fmt(app.lastSaved) : '—'}</dd>
          </dl>
        </section>
        <section>
          <h2><History size={16} /> {t('file.versions')}</h2>
          {versions.length === 0 && <p className="lw-muted">{t('file.noVersions')}</p>}
          {versions.map((v) => (
            <div key={v.vid} className="lw-recent-row">
              <span className="lw-recent-open static"><FileText size={16} /><span className="lw-recent-title">{fmt(v.at)}</span></span>
              <button type="button" className="lw-btn" onClick={() => { loadContent({ id: v.doc.id, title: v.doc.title, settings: v.doc.settings, json: v.doc.content, created: v.doc.created }); app.set({ dirty: true }); app.toast(t('file.restored'), 'success') }}><RotateCcw size={14} /> <span className="lw-btn-label">{t('file.restore')}</span></button>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}

export function StartScreen({ recovery, onRecover }: { recovery: any; onRecover: () => void }) {
  const t = useT()
  const app = useApp()
  return (
    <div className="lw-start">
      <aside className="lw-start-side">
        <img src={emblem} alt="" width={84} height={84} />
        <h1>{t('app.name')}</h1>
        <p>{t('app.tagline')}</p>
        <DesktopLink />
        <div className="lw-start-langs">
          {(['en', 'he', 'ar'] as const).map((l) => <button type="button" key={l} className={app.lang === l ? 'on' : ''} onClick={() => app.set({ lang: l })}>{t('lang.' + l)}</button>)}
        </div>
      </aside>
      <main className="lw-start-main">
        <h2>{t('start.greeting')}</h2>
        {recovery && (
          <button type="button" className="lw-big-action primary" onClick={onRecover}><RotateCcw size={22} /><div><b>{t('start.continue')}</b><span dir="auto">{recovery.title}</span></div></button>
        )}
        <h3>{t('start.new')}</h3>
        <TemplateGallery />
        <div className="lw-start-cols">
          <div>
            <h3>{t('start.recent')}</h3>
            <RecentList />
          </div>
          <div>
            <h3>{t('start.open')}</h3>
            <button type="button" className="lw-big-action" onClick={pickFile}><FolderOpen size={22} /><div><b>{t('file.browse')}</b><span>{t('file.openHint')}</span></div></button>
          </div>
        </div>
      </main>
    </div>
  )
}

export function Splash() {
  const t = useT()
  return (
    <div className="lw-splash" role="status" aria-live="polite">
      <div className="lw-splash-inner">
        <img src={emblem} alt="" className="lw-splash-logo" />
        <div className="lw-wordmark"><span className="w1">Lasteast</span><span className="w2">Write</span></div>
        <div className="lw-splash-tag">{t('app.tagline')}</div>
        <div className="lw-splash-bar"><i /></div>
        <div className="lw-splash-msg">{t('app.loading')}</div>
      </div>
    </div>
  )
}
