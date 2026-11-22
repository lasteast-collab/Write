// Font catalogue. Each entry lists the installed system font first, then a
// metric-compatible or look-alike web font (loaded from Google Fonts) so the
// document renders the same on machines that do not have the system font.
export interface FontDef { name: string; stack: string; script: 'latin' | 'hebrew' | 'arabic' | 'multi' }

export const FONTS: FontDef[] = [
  { name: 'Aptos', stack: "Aptos, 'Segoe UI', Inter, Arimo, sans-serif", script: 'latin' },
  { name: 'Aptos Display', stack: "'Aptos Display', Aptos, 'Segoe UI', Inter, sans-serif", script: 'latin' },
  { name: 'Calibri', stack: "Calibri, Carlito, sans-serif", script: 'latin' },
  { name: 'Arial', stack: "Arial, Arimo, 'Liberation Sans', sans-serif", script: 'multi' },
  { name: 'Times New Roman', stack: "'Times New Roman', Tinos, 'Liberation Serif', serif", script: 'multi' },
  { name: 'Georgia', stack: "Georgia, Gelasio, serif", script: 'latin' },
  { name: 'Cambria', stack: "Cambria, Caladea, serif", script: 'latin' },
  { name: 'Courier New', stack: "'Courier New', Cousine, monospace", script: 'multi' },
  { name: 'Verdana', stack: "Verdana, 'DejaVu Sans', sans-serif", script: 'latin' },
  { name: 'Segoe UI', stack: "'Segoe UI', Inter, sans-serif", script: 'latin' },
  { name: 'Inter', stack: "Inter, sans-serif", script: 'latin' },
  { name: 'Roboto', stack: "Roboto, sans-serif", script: 'latin' },
  { name: 'Merriweather', stack: "Merriweather, serif", script: 'latin' },
  { name: 'Lora', stack: "Lora, serif", script: 'latin' },
  // Hebrew
  { name: 'David', stack: "David, 'David Libre', 'Noto Serif Hebrew', serif", script: 'hebrew' },
  { name: 'FrankRuehl', stack: "FrankRuehl, 'Frank Ruehl CLM', 'Frank Ruhl Libre', serif", script: 'hebrew' },
  { name: 'Miriam', stack: "Miriam, 'Miriam Libre', sans-serif", script: 'hebrew' },
  { name: 'Narkisim', stack: "Narkisim, 'Noto Sans Hebrew', sans-serif", script: 'hebrew' },
  { name: 'Heebo', stack: "Heebo, sans-serif", script: 'hebrew' },
  { name: 'Rubik', stack: "Rubik, sans-serif", script: 'hebrew' },
  { name: 'Assistant', stack: "Assistant, sans-serif", script: 'hebrew' },
  { name: 'Noto Sans Hebrew', stack: "'Noto Sans Hebrew', sans-serif", script: 'hebrew' },
  // Arabic
  { name: 'Noto Naskh Arabic', stack: "'Noto Naskh Arabic', serif", script: 'arabic' },
  { name: 'Noto Sans Arabic', stack: "'Noto Sans Arabic', sans-serif", script: 'arabic' },
  { name: 'Amiri', stack: "Amiri, serif", script: 'arabic' },
  { name: 'Cairo', stack: "Cairo, sans-serif", script: 'arabic' },
  { name: 'Tajawal', stack: "Tajawal, sans-serif", script: 'arabic' },
  { name: 'Traditional Arabic', stack: "'Traditional Arabic', Amiri, serif", script: 'arabic' },
  { name: 'Simplified Arabic', stack: "'Simplified Arabic', 'Noto Naskh Arabic', serif", script: 'arabic' },
]

export const GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?' +
  [
    'Inter:wght@400;500;600;700', 'Arimo:ital,wght@0,400;0,700;1,400;1,700', 'Tinos:ital,wght@0,400;0,700;1,400;1,700',
    'Carlito:ital,wght@0,400;0,700;1,400;1,700', 'Cousine:wght@400;700', 'Gelasio:ital,wght@0,400;0,700;1,400', 'Caladea:wght@400;700',
    'Roboto:wght@400;700', 'Merriweather:wght@400;700', 'Lora:ital,wght@0,400;0,700;1,400',
    'David+Libre:wght@400;700', 'Frank+Ruhl+Libre:wght@400;700', 'Miriam+Libre:wght@400;700', 'Noto+Serif+Hebrew:wght@400;700',
    'Noto+Sans+Hebrew:wght@400;700', 'Heebo:wght@400;700', 'Rubik:wght@400;700', 'Assistant:wght@400;700',
    'Noto+Naskh+Arabic:wght@400;700', 'Noto+Sans+Arabic:wght@400;600;700', 'Amiri:ital,wght@0,400;0,700;1,400', 'Cairo:wght@400;700', 'Tajawal:wght@400;700',
  ].map((f) => 'family=' + f).join('&') + '&display=swap'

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
