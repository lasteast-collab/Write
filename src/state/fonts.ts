// Font catalogue. Each entry lists the installed system font first, then a
// metric-compatible or look-alike web font (loaded from Google Fonts) so the
// document renders the same on machines that do not have the system font.
// Every web font below is free to use, embed and share under the SIL Open Font License
// (or Apache 2.0), served by Google Fonts. System fonts (Arial, David, Calibri…) are listed
// first in each stack so installed copies win; the free font is the fallback.
export interface FontDef { name: string; stack: string; script: 'latin' | 'hebrew' | 'arabic' | 'multi'; google?: string }

const g = (family: string, weights = '400;700', ital = false) =>
  family.replace(/ /g, '+') + (weights ? (ital ? `:ital,wght@${weights.split(';').map((w) => '0,' + w).join(';')};${weights.split(';').map((w) => '1,' + w).join(';')}` : `:wght@${weights}`) : '')

export const FONTS: FontDef[] = [
  // ---- Office-compatible stacks (system font first, metric-compatible free font second)
  { name: 'Aptos', stack: "Aptos, 'Segoe UI', Inter, Arimo, sans-serif", script: 'latin', google: g('Inter', '400;500;600;700') },
  { name: 'Aptos Display', stack: "'Aptos Display', Aptos, 'Segoe UI', Inter, sans-serif", script: 'latin' },
  { name: 'Calibri', stack: "Calibri, Carlito, sans-serif", script: 'latin', google: g('Carlito', '400;700', true) },
  { name: 'Arial', stack: "Arial, Arimo, 'Liberation Sans', sans-serif", script: 'multi', google: g('Arimo', '400;700', true) },
  { name: 'Times New Roman', stack: "'Times New Roman', Tinos, 'Liberation Serif', serif", script: 'multi', google: g('Tinos', '400;700', true) },
  { name: 'Georgia', stack: "Georgia, Gelasio, serif", script: 'latin', google: g('Gelasio', '400;700', true) },
  { name: 'Cambria', stack: "Cambria, Caladea, serif", script: 'latin', google: g('Caladea', '400;700', true) },
  { name: 'Courier New', stack: "'Courier New', Cousine, monospace", script: 'multi', google: g('Cousine') },
  { name: 'Verdana', stack: "Verdana, 'DejaVu Sans', sans-serif", script: 'latin' },
  { name: 'Segoe UI', stack: "'Segoe UI', Inter, sans-serif", script: 'latin' },
  // ---- Free Latin fonts
  { name: 'Inter', stack: "Inter, sans-serif", script: 'latin' },
  { name: 'Roboto', stack: "Roboto, sans-serif", script: 'latin', google: g('Roboto', '400;700', true) },
  { name: 'Open Sans', stack: "'Open Sans', sans-serif", script: 'multi', google: g('Open Sans', '400;700', true) },
  { name: 'Lato', stack: "Lato, sans-serif", script: 'latin', google: g('Lato', '400;700', true) },
  { name: 'Montserrat', stack: "Montserrat, sans-serif", script: 'latin', google: g('Montserrat', '400;700', true) },
  { name: 'Poppins', stack: "Poppins, sans-serif", script: 'latin', google: g('Poppins', '400;700', true) },
  { name: 'Nunito', stack: "Nunito, sans-serif", script: 'latin', google: g('Nunito', '400;700', true) },
  { name: 'Raleway', stack: "Raleway, sans-serif", script: 'latin', google: g('Raleway', '400;700', true) },
  { name: 'Work Sans', stack: "'Work Sans', sans-serif", script: 'latin', google: g('Work Sans', '400;700', true) },
  { name: 'Fira Sans', stack: "'Fira Sans', sans-serif", script: 'latin', google: g('Fira Sans', '400;700', true) },
  { name: 'PT Sans', stack: "'PT Sans', sans-serif", script: 'latin', google: g('PT Sans', '400;700', true) },
  { name: 'Source Sans 3', stack: "'Source Sans 3', sans-serif", script: 'latin', google: g('Source Sans 3', '400;700', true) },
  { name: 'Noto Sans', stack: "'Noto Sans', sans-serif", script: 'latin', google: g('Noto Sans', '400;700', true) },
  { name: 'IBM Plex Sans', stack: "'IBM Plex Sans', sans-serif", script: 'latin', google: g('IBM Plex Sans', '400;700', true) },
  { name: 'Lexend', stack: "Lexend, sans-serif", script: 'latin', google: g('Lexend') },
  { name: 'Atkinson Hyperlegible', stack: "'Atkinson Hyperlegible', sans-serif", script: 'latin', google: g('Atkinson Hyperlegible', '400;700', true) },
  { name: 'Oswald', stack: "Oswald, sans-serif", script: 'latin', google: g('Oswald') },
  { name: 'Merriweather', stack: "Merriweather, serif", script: 'latin', google: g('Merriweather') },
  { name: 'Lora', stack: "Lora, serif", script: 'latin', google: g('Lora', '400;700', true) },
  { name: 'Playfair Display', stack: "'Playfair Display', serif", script: 'latin', google: g('Playfair Display', '400;700', true) },
  { name: 'EB Garamond', stack: "'EB Garamond', serif", script: 'latin', google: g('EB Garamond', '400;700', true) },
  { name: 'Libre Baskerville', stack: "'Libre Baskerville', serif", script: 'latin', google: g('Libre Baskerville') },
  { name: 'Crimson Pro', stack: "'Crimson Pro', serif", script: 'latin', google: g('Crimson Pro', '400;700', true) },
  { name: 'PT Serif', stack: "'PT Serif', serif", script: 'latin', google: g('PT Serif', '400;700', true) },
  { name: 'Source Serif 4', stack: "'Source Serif 4', serif", script: 'latin', google: g('Source Serif 4', '400;700', true) },
  { name: 'Noto Serif', stack: "'Noto Serif', serif", script: 'latin', google: g('Noto Serif', '400;700', true) },
  { name: 'IBM Plex Serif', stack: "'IBM Plex Serif', serif", script: 'latin', google: g('IBM Plex Serif', '400;700', true) },
  { name: 'Roboto Slab', stack: "'Roboto Slab', serif", script: 'latin', google: g('Roboto Slab') },
  { name: 'Courier Prime', stack: "'Courier Prime', monospace", script: 'latin', google: g('Courier Prime', '400;700', true) },
  { name: 'JetBrains Mono', stack: "'JetBrains Mono', monospace", script: 'latin', google: g('JetBrains Mono') },
  { name: 'IBM Plex Mono', stack: "'IBM Plex Mono', monospace", script: 'latin', google: g('IBM Plex Mono') },
  { name: 'Comic Neue', stack: "'Comic Neue', 'Comic Sans MS', cursive", script: 'latin', google: g('Comic Neue') },
  { name: 'Caveat', stack: "Caveat, cursive", script: 'latin', google: g('Caveat') },
  // ---- Hebrew
  { name: 'David', stack: "David, 'David Libre', 'Noto Serif Hebrew', serif", script: 'hebrew', google: g('David Libre') },
  { name: 'FrankRuehl', stack: "FrankRuehl, 'Frank Ruehl CLM', 'Frank Ruhl Libre', serif", script: 'hebrew', google: g('Frank Ruhl Libre') },
  { name: 'Miriam', stack: "Miriam, 'Miriam Libre', sans-serif", script: 'hebrew', google: g('Miriam Libre') },
  { name: 'Narkisim', stack: "Narkisim, 'Noto Sans Hebrew', sans-serif", script: 'hebrew' },
  { name: 'Heebo', stack: "Heebo, sans-serif", script: 'hebrew', google: g('Heebo') },
  { name: 'Rubik', stack: "Rubik, sans-serif", script: 'hebrew', google: g('Rubik', '400;700', true) },
  { name: 'Assistant', stack: "Assistant, sans-serif", script: 'hebrew', google: g('Assistant') },
  { name: 'Alef', stack: "Alef, sans-serif", script: 'hebrew', google: g('Alef') },
  { name: 'Varela Round', stack: "'Varela Round', sans-serif", script: 'hebrew', google: g('Varela Round', '') },
  { name: 'Secular One', stack: "'Secular One', sans-serif", script: 'hebrew', google: g('Secular One', '') },
  { name: 'Suez One', stack: "'Suez One', serif", script: 'hebrew', google: g('Suez One', '') },
  { name: 'Bellefair', stack: "Bellefair, serif", script: 'hebrew', google: g('Bellefair', '') },
  { name: 'Karantina', stack: "Karantina, sans-serif", script: 'hebrew', google: g('Karantina') },
  { name: 'Amatic SC', stack: "'Amatic SC', cursive", script: 'hebrew', google: g('Amatic SC') },
  { name: 'IBM Plex Sans Hebrew', stack: "'IBM Plex Sans Hebrew', sans-serif", script: 'hebrew', google: g('IBM Plex Sans Hebrew') },
  { name: 'Noto Sans Hebrew', stack: "'Noto Sans Hebrew', sans-serif", script: 'hebrew', google: g('Noto Sans Hebrew') },
  { name: 'Noto Serif Hebrew', stack: "'Noto Serif Hebrew', serif", script: 'hebrew', google: g('Noto Serif Hebrew') },
  { name: 'Noto Rashi Hebrew', stack: "'Noto Rashi Hebrew', serif", script: 'hebrew', google: g('Noto Rashi Hebrew') },
  // ---- Arabic
  { name: 'Noto Naskh Arabic', stack: "'Noto Naskh Arabic', serif", script: 'arabic', google: g('Noto Naskh Arabic') },
  { name: 'Noto Sans Arabic', stack: "'Noto Sans Arabic', sans-serif", script: 'arabic', google: g('Noto Sans Arabic', '400;600;700') },
  { name: 'Noto Kufi Arabic', stack: "'Noto Kufi Arabic', sans-serif", script: 'arabic', google: g('Noto Kufi Arabic') },
  { name: 'Amiri', stack: "Amiri, serif", script: 'arabic', google: g('Amiri', '400;700', true) },
  { name: 'Scheherazade New', stack: "'Scheherazade New', serif", script: 'arabic', google: g('Scheherazade New') },
  { name: 'Lateef', stack: "Lateef, serif", script: 'arabic', google: g('Lateef') },
  { name: 'Markazi Text', stack: "'Markazi Text', serif", script: 'arabic', google: g('Markazi Text') },
  { name: 'Aref Ruqaa', stack: "'Aref Ruqaa', serif", script: 'arabic', google: g('Aref Ruqaa') },
  { name: 'Cairo', stack: "Cairo, sans-serif", script: 'arabic', google: g('Cairo') },
  { name: 'Tajawal', stack: "Tajawal, sans-serif", script: 'arabic', google: g('Tajawal') },
  { name: 'Almarai', stack: "Almarai, sans-serif", script: 'arabic', google: g('Almarai') },
  { name: 'IBM Plex Sans Arabic', stack: "'IBM Plex Sans Arabic', sans-serif", script: 'arabic', google: g('IBM Plex Sans Arabic') },
  { name: 'Readex Pro', stack: "'Readex Pro', sans-serif", script: 'arabic', google: g('Readex Pro') },
  { name: 'Alexandria', stack: "Alexandria, sans-serif", script: 'arabic', google: g('Alexandria') },
  { name: 'Changa', stack: "Changa, sans-serif", script: 'arabic', google: g('Changa') },
  { name: 'El Messiri', stack: "'El Messiri', sans-serif", script: 'arabic', google: g('El Messiri') },
  { name: 'Reem Kufi', stack: "'Reem Kufi', sans-serif", script: 'arabic', google: g('Reem Kufi') },
  { name: 'Harmattan', stack: "Harmattan, sans-serif", script: 'arabic', google: g('Harmattan') },
  { name: 'Traditional Arabic', stack: "'Traditional Arabic', Amiri, serif", script: 'arabic' },
  { name: 'Simplified Arabic', stack: "'Simplified Arabic', 'Noto Naskh Arabic', serif", script: 'arabic' },
]

/** One stylesheet URL per family, so an unavailable family or weight can never block the others. */
export const GOOGLE_FONT_URLS: string[] = [...new Set(FONTS.filter((f) => f.google).map((f) => f.google!))]
  .map((spec) => `https://fonts.googleapis.com/css2?family=${spec}&display=swap`)
/** Fonts used by a document, for exports: only the families actually referenced. */
export function fontUrlsFor(names: string[]): string[] {
  const set = new Set(names.map((n) => n.toLowerCase()))
  return [...new Set(FONTS.filter((f) => f.google && set.has(f.name.toLowerCase())).map((f) => f.google!))]
    .map((spec) => `https://fonts.googleapis.com/css2?family=${spec}&display=swap`)
}
export const GOOGLE_FONTS_URL = GOOGLE_FONT_URLS[0]

const byName = new Map(FONTS.map((f) => [f.name.toLowerCase(), f]))
export function fontStack(name?: string | null): string {
  if (!name) return ''
  const f = byName.get(name.toLowerCase().replace(/['"]/g, '').split(',')[0].trim())
  return f ? f.stack : `'${name}', sans-serif`
}
/** Turn a CSS font-family value back into the catalogue name shown in the UI. */
export function fontNameFromCss(css?: string | null): string {
  if (!css) return ''
  const first = css.split(',')[0].replace(/['"]/g, '').trim()
  return first
}

export const FONT_SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72]

export interface ThemeDef { id: string; body: string; heading: string; color: string }
export const THEMES: ThemeDef[] = [
  { id: 'lasteast', body: 'Aptos', heading: 'Aptos Display', color: '#1d4fa3' },
  { id: 'classic', body: 'Times New Roman', heading: 'Times New Roman', color: '#1f2937' },
  { id: 'modern', body: 'Inter', heading: 'Inter', color: '#0f766e' },
  { id: 'academic', body: 'Merriweather', heading: 'Merriweather', color: '#7c2d12' },
  { id: 'elegant', body: 'Lora', heading: 'Georgia', color: '#6d28d9' },
  { id: 'frank', body: 'David', heading: 'FrankRuehl', color: '#1e3a8a' },
  { id: 'heebo', body: 'Assistant', heading: 'Heebo', color: '#0e7490' },
  { id: 'naskh', body: 'Noto Naskh Arabic', heading: 'Noto Sans Arabic', color: '#14532d' },
  { id: 'amiri', body: 'Amiri', heading: 'Cairo', color: '#7f1d1d' },
]

export const HEADING_COLORS = ['#1d4fa3', '#0f766e', '#7c2d12', '#6d28d9', '#14532d', '#9d174d', '#1f2937', '#b45309']
