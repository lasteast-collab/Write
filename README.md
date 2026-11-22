# Lasteast Write

**Write anything. Create everything.**

A professional word processor with full English, Hebrew (עברית) and Arabic (العربية) support, built with React, TypeScript and ProseMirror (Tiptap 3).

## Run it

- **Standalone:** open `lasteast-write.html` in Chrome, Edge or Firefox. It is one self-contained file and works offline (fonts fall back to system fonts when offline).
- **Develop:** `npm install`, then `npm run dev`
- **Build:** `npm run build` → `dist/index.html` (single file)

## What is implemented (Phase 1 + core of Phase 2/3/4)

| Area | Status |
|---|---|
| Brand: logo, app icon, splash with animation, start screen, About | ✅ |
| Interface languages EN / HE / AR, switch live, full RTL mirroring of ribbon, menus, dialogs, panes, status bar | ✅ |
| Bidirectional text: per-paragraph LTR/RTL/auto (Unicode first-strong rule), document direction independent of UI language, Ctrl+Right/Left Shift | ✅ |
| Ribbon: Home, Insert, Design, Layout, References, Review, View + contextual Table Design and Picture Format tabs | ✅ |
| Quick Access Toolbar (customizable), light/dark mode, ruler with draggable margins, navigation pane, status bar, zoom (slider, 100%, one page, page width) | ✅ |
| Formatting: fonts (incl. David, FrankRuehl, Noto Naskh/Sans Arabic, Amiri…), size, grow/shrink, B/I/U, double underline, strike, sub/superscript, highlight, color, change case, clear | ✅ |
| Paragraph: bullets, numbering, multilevel (Tab), alignment, indent, line & paragraph spacing, shading, borders, sort, formatting marks | ✅ |
| Styles: Normal, No Spacing, Title, Subtitle, Heading 1–6, Quote, Intense Quote | ✅ |
| Find / Replace / Replace All (case, whole word incl. Hebrew/Arabic, regex), Go To, Select All | ✅ |
| Clipboard: cut/copy/paste, paste-as-plain-text, clipboard history, format painter | ✅ |
| Page engine: real paper sizes (A3/A4/A5/Letter/Legal/Executive/custom), margins, orientation, automatic pagination, page breaks, headers/footers with fields, page numbers, different first page, watermark, page color, page borders | ✅ |
| Tables: grid insert, dialog, rows/cols, merge/split, header row, shading, vertical align, 5 styles, sort, text↔table, column resize | ✅ |
| Images: insert, drag & drop, paste, resize handle, width presets, align, square wrap, border, rotate, transparency, alt text | ✅ |
| Links, cover page, blank page, horizontal line, date/time (incl. Hebrew & Hijri calendars), symbols & Unicode insertion | ✅ |
| Design: 9 themes (incl. Hebrew and Arabic), heading colors, font pairs, paragraph spacing presets | ✅ |
| Table of contents (insert/update/remove, clickable, page numbers) | ✅ |
| Review: spelling (browser spell-checker with document language), word/character count, reading time | ✅ |
| Views: Print Layout, Web Layout, Read Mode, Focus Mode, Full Screen | ✅ |
| Files: local library (IndexedDB), AutoSave, version history with restore, crash recovery, recent documents, 12 templates (EN/HE/AR) | ✅ |
| Import: .lwrite, .docx, .html, .md, .txt — Export: .lwrite, .docx (page setup, headers/footers with live page fields, bidi runs, lists, tables, images, TOC), .html, .md, .txt, PDF via Print | ✅ |
| AI assistant panel: 14 actions + custom prompt, selection or whole document, streaming preview, apply only on approval; modular provider (`src/ai/provider.ts`) | ✅ (provider: Claude when run inside Claude) |
| Context menu, keyboard shortcuts (F1 for the list), toasts, accessibility roles/labels, reduced-motion support | ✅ |

## Not yet implemented (later phases)

Footnotes/endnotes, citations & bibliography, captions, index; mail merge; comments and Track Changes, compare/combine, protection & password; section breaks, columns, line numbering, hyphenation; shapes, charts, SmartArt, equation editor, text boxes, drop cap; tables splitting across pages with repeated header rows; ODT/RTF/DOC; desktop installer (Electron/Tauri) and file associations; custom keyboard shortcut editor.

Known limits: a single table or image taller than one page is not split across pages; DOCX import keeps content and structure but not page setup or paragraph direction (direction is re-detected automatically).

## Architecture

```
src/
  state/      zustand store, document model types, fonts & themes
  editor/     Tiptap extensions (paragraph format, bidi, double underline, page break, TOC, images, tables),
              pagination engine (decoration-based, never mutates the document), search, commands
  io/         IndexedDB library, downloads, DOCX export (docx), DOCX import (mammoth), HTML/MD/TXT
  ai/         provider interface + prompt builder + output sanitizer
  i18n/       en / he / ar dictionaries (type-checked: every key must exist in all three)
  ui/         ribbon, workspace (pages, header/footer, ruler), chrome, backstage, dialogs, overlays
```

Document file format `.lwrite` is JSON: `{ format, version, id, title, settings, content }` where `content` is the ProseMirror document.
