import type { DocSettings } from '../state/types'
import { SPACING_PRESETS } from '../state/types'
import { fontStack } from '../state/fonts'

/**
 * Document typography as CSS, scoped to `.lw-doc`. Used live in the editor and
 * embedded in HTML exports so both render identically.
 * Rule: blocks only use margin-bottom (never margin-top) so the pagination
 * engine's measurements are not disturbed by margin collapsing.
 */
export function docCss(s: DocSettings) {
  const sp = SPACING_PRESETS[s.spacingPreset] || SPACING_PRESETS.default
  const body = fontStack(s.bodyFont)
  const head = fontStack(s.headingFont)
  return `
.lw-doc{font-family:${body};font-size:${s.fontSize}pt;line-height:${sp.line};color:#111827;--lw-pa:${sp.after}pt;--lw-hc:${s.headingColor};font-kerning:normal;font-variant-ligatures:common-ligatures contextual;text-rendering:optimizeLegibility;overflow-wrap:break-word}
.lw-doc p,.lw-doc h1,.lw-doc h2,.lw-doc h3,.lw-doc h4,.lw-doc h5,.lw-doc h6,.lw-doc ul,.lw-doc ol,.lw-doc blockquote,.lw-doc .tableWrapper,.lw-doc table,.lw-doc hr,.lw-doc .lw-toc,.lw-doc .lw-img-wrap,.lw-doc img.lw-img{margin:0 0 var(--lw-pa) 0}
.lw-doc p{min-height:1lh}
.lw-doc li>p{margin:0}
.lw-doc ul,.lw-doc ol{padding-inline-start:1.6em}
.lw-doc ul ul,.lw-doc ol ol,.lw-doc ul ol,.lw-doc ol ul{margin:0}
.lw-doc ol{list-style:decimal}.lw-doc ol ol{list-style:lower-alpha}.lw-doc ol ol ol{list-style:lower-roman}
.lw-doc ul{list-style:disc}.lw-doc ul ul{list-style:circle}.lw-doc ul ul ul{list-style:square}
.lw-doc h1,.lw-doc h2,.lw-doc h3,.lw-doc h4,.lw-doc h5,.lw-doc h6{font-family:${head};color:var(--lw-hc);font-weight:600;line-height:1.2}
.lw-doc h1{font-size:${(s.fontSize * 1.75).toFixed(1)}pt;padding-top:12pt}
.lw-doc h2{font-size:${(s.fontSize * 1.4).toFixed(1)}pt;padding-top:9pt}
.lw-doc h3{font-size:${(s.fontSize * 1.2).toFixed(1)}pt;padding-top:6pt}
.lw-doc h4{font-size:${(s.fontSize * 1.08).toFixed(1)}pt;padding-top:4pt;font-style:italic}
.lw-doc h5{font-size:${s.fontSize}pt;padding-top:4pt}
.lw-doc h6{font-size:${s.fontSize}pt;padding-top:4pt;font-style:italic;color:#4b5563}
.lw-doc p.lw-s-title{font-family:${head};font-size:${(s.fontSize * 2.6).toFixed(1)}pt;line-height:1.1;letter-spacing:-.01em;margin-bottom:6pt}
.lw-doc p.lw-s-subtitle{font-size:${(s.fontSize * 1.3).toFixed(1)}pt;color:#4b5563;letter-spacing:.02em}
.lw-doc p.lw-s-nospacing{margin-bottom:0;line-height:1}
.lw-doc blockquote{padding:4pt 14pt;border-inline-start:3px solid #cbd5e1;color:#374151;font-style:italic}
.lw-doc blockquote>*:last-child{margin-bottom:0}
.lw-doc blockquote.lw-s-intense{border:none;border-top:1.5px solid var(--lw-hc);border-bottom:1.5px solid var(--lw-hc);color:var(--lw-hc);text-align:center;padding:10pt 28pt;margin-inline:30pt}
.lw-doc a{color:#1d4ed8;text-decoration:underline}
.lw-doc u.lw-dbl{text-decoration-line:underline;text-decoration-style:double}
.lw-doc mark{border-radius:1px;padding:0 1px;color:inherit}
.lw-doc hr{border:none;border-top:1px solid #9ca3af;height:0}
.lw-doc table{border-collapse:collapse;width:100%;table-layout:fixed}
.lw-doc td,.lw-doc th{border:1px solid #9ca3af;padding:4pt 6pt;vertical-align:top;position:relative;min-width:2em}
.lw-doc th{background:#eef2f9;font-weight:600;text-align:start}
.lw-doc td>p,.lw-doc th>p{margin:0}
.lw-doc .lw-border-box{border:1px solid #6b7280;padding:4pt 6pt}
.lw-doc .lw-border-bottom{border-bottom:1px solid #6b7280;padding-bottom:3pt}
.lw-doc .lw-border-top{border-top:1px solid #6b7280;padding-top:3pt}
.lw-doc .lw-border-left{border-inline-start:3px solid var(--lw-hc);padding-inline-start:8pt}
.lw-doc .lw-toc{border-top:1px solid #d1d5db;border-bottom:1px solid #d1d5db;padding:8pt 0}
.lw-doc .lw-toc-title{font-family:${head};color:var(--lw-hc);font-size:${(s.fontSize * 1.4).toFixed(1)}pt;margin-bottom:6pt}
.lw-doc .lw-toc-item{display:flex;align-items:baseline;gap:4pt;cursor:pointer}
.lw-doc .lw-toc-l2{padding-inline-start:1.2em}.lw-doc .lw-toc-l3{padding-inline-start:2.4em;font-size:.95em}
.lw-doc .lw-toc-dots{flex:1;border-bottom:1px dotted #9ca3af;transform:translateY(-3px)}
.lw-doc .lw-page-break{height:0;margin:0;border:none}
.lw-doc .lw-img-wrap{position:relative;display:block;line-height:0}
.lw-doc .lw-img-wrap[data-wrap=left]{float:left;margin:0 12px 6px 0}
.lw-doc .lw-img-wrap[data-wrap=right]{float:right;margin:0 0 6px 12px}
.lw-doc .lw-img-wrap[data-wrap=none][data-align=center]{text-align:center}
.lw-doc .lw-img-wrap[data-wrap=none][data-align=right]{text-align:right}
.lw-doc .lw-img-wrap[data-wrap=none][data-align=left]{text-align:left}
.lw-doc .lw-img-wrap img{display:inline-block}
.lw-doc table.lw-tbl-blue th{background:#1d4fa3;color:#fff;border-color:#1d4fa3}
.lw-doc table.lw-tbl-blue td{border-color:#bfd0ee}
.lw-doc table.lw-tbl-plain td,.lw-doc table.lw-tbl-plain th{border-color:transparent;background:none}
.lw-doc table.lw-tbl-striped tr:nth-child(even) td{background:#f1f5fb}
.lw-doc table.lw-tbl-striped th{background:#dbe5f5}
.lw-doc table.lw-tbl-minimal td,.lw-doc table.lw-tbl-minimal th{border-left:none;border-right:none;border-color:#cbd5e1;background:none}
.lw-doc table.lw-tbl-minimal th{border-bottom:2px solid #111827}
`
}
