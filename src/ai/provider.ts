/**
 * Modular AI provider layer. The UI talks only to `AIProvider`; concrete providers can be
 * swapped (e.g. a REST endpoint configured in a desktop build) without touching the panel.
 */
export interface AIRequest { prompt: string; signal?: AbortSignal; onText?: (fullText: string) => void }
export interface AIProvider {
  id: string
  name: string
  available(): Promise<boolean>
  complete(req: AIRequest): Promise<string>
}

/** Uses Claude through the host page when Lasteast Write runs inside Claude. */
class ClaudeHostProvider implements AIProvider {
  id = 'claude-host'
  name = 'Claude'
  private sample: any = undefined
  private async get() {
    if (this.sample !== undefined) return this.sample
    if (!window.claude?.use) { this.sample = null; return null }
    this.sample = await Promise.race([window.claude.use('sample'), new Promise((r) => setTimeout(() => r(null), 8000))]).catch(() => null)
    return this.sample
  }
  async available() { return !!(await this.get()) }
  async complete({ prompt, signal, onText }: AIRequest) {
    const s = await this.get()
    if (!s) throw Object.assign(new Error('unavailable'), { code: 'unavailable' })
    const r = await s(prompt, { signal, cache: false, onText: onText ? ({ text }: { text: string }) => onText(text) : undefined })
    return r.text as string
  }
}

export const providers: AIProvider[] = [new ClaudeHostProvider()]
export const activeProvider = () => providers[0]

export type AIAction = 'rewrite' | 'grammar' | 'summarize' | 'expand' | 'tone' | 'translate' | 'outline' | 'headings' | 'explain' | 'table' | 'quiz' | 'academic' | 'letter' | 'report'

const LANG_NAMES: Record<string, string> = { en: 'English', he: 'Hebrew', ar: 'Arabic' }

export function buildPrompt(action: AIAction | 'custom', text: string, opts: { tone?: string; target?: string; custom?: string; uiLang: string }) {
  const instr: Record<string, string> = {
    rewrite: 'Rewrite the text to be clearer and better written while keeping its meaning and language.',
    grammar: 'Correct all grammar, spelling and punctuation mistakes. Keep wording otherwise unchanged and keep the same language.',
    summarize: 'Summarize the text concisely in the same language. Use a short paragraph followed by key points as a bulleted list.',
    expand: 'Expand the text with more detail, examples and explanation, in the same language and style.',
    tone: `Rewrite the text in a ${opts.tone || 'formal'} tone, in the same language.`,
    translate: `Translate the text into ${LANG_NAMES[opts.target || 'en']}. Preserve formatting, names and numbers.`,
    outline: 'Create a structured outline for a document about this text, using headings and nested bullet lists, in the same language.',
    headings: 'Suggest 5 strong headings for this content, in the same language, as a bulleted list.',
    explain: `Explain this text in simple terms for a general reader, in ${LANG_NAMES[opts.uiLang] || 'English'}.`,
    table: 'Convert the information in the text into a well-organized table with a header row, in the same language.',
    quiz: 'Create a quiz / worksheet based on the text: 5 multiple-choice questions and 3 short-answer questions, with an answer key at the end. Same language as the text.',
    academic: 'Improve the academic quality of the text: precise vocabulary, formal register, clear argument structure, hedging where appropriate. Same language.',
    letter: 'Draft a professional letter based on these notes, in the same language as the notes.',
    report: 'Draft a structured report (title, summary, sections with headings, conclusion) based on these notes, in the same language.',
    custom: opts.custom || '',
  }
  return `You are the writing assistant inside the Lasteast Write word processor.
Task: ${instr[action]}

Output rules:
- Return ONLY the resulting content as a simple HTML fragment, with no commentary before or after and no code fences.
- Allowed tags: p, h1, h2, h3, strong, em, u, ul, ol, li, table, tr, th, td, blockquote, br.
- For Hebrew or Arabic paragraphs add dir="rtl" to the block element.

Text:
"""
${text}
"""`
}

/** Keep only safe, supported markup from model output. */
export function sanitizeHtml(html: string) {
  html = html.replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/i, '')
  const allowed = new Set(['P', 'H1', 'H2', 'H3', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'BLOCKQUOTE', 'BR'])
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const walk = (el: Element) => {
    for (const child of [...el.children]) {
      walk(child)
      if (!allowed.has(child.tagName)) { child.replaceWith(...child.childNodes) ; continue }
      for (const a of [...child.attributes]) if (a.name !== 'dir') child.removeAttribute(a.name)
    }
  }
  const root = doc.body.firstElementChild!
  walk(root)
  let out = root.innerHTML.trim()
  if (out && !/^</.test(out)) out = out.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')
  return out
}
