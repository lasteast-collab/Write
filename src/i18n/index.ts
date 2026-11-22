import en from './en'
import he from './he'
import ar from './ar'
import { useApp } from '../state/store'
import type { Lang } from '../state/types'

export type TKey = keyof typeof en
const dicts: Record<Lang, Record<string, string>> = { en, he, ar }
export const LOCALES: Record<Lang, string> = { en: 'en-US', he: 'he-IL', ar: 'ar' }
export const isRtlLang = (l: Lang) => l === 'he' || l === 'ar'

export function translate(lang: Lang, key: TKey | string, vars?: Record<string, string | number>) {
  let s = dicts[lang][key] ?? (en as Record<string, string>)[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  return s
}

/** Hook: translation function bound to the current interface language (re-renders on change). */
export function useT() {
  const lang = useApp((s) => s.lang)
  return (key: TKey | string, vars?: Record<string, string | number>) => translate(lang, key, vars)
}
export const tNow = (key: TKey | string, vars?: Record<string, string | number>) => translate(useApp.getState().lang, key, vars)

/** Format numbers in the UI locale (Arabic uses Arabic-Indic digits only if the user's locale wants it; we keep Western digits). */
export const fmtNum = (n: number) => n.toLocaleString(LOCALES[useApp.getState().lang] === 'ar' ? 'ar-u-nu-latn' : LOCALES[useApp.getState().lang])
