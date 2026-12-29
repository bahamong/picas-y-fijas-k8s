import { useEffect, useState } from 'preact/hooks'
import { setPreference } from '../data/storage'
import type { Score } from '../game/number'
import { en, type Texts } from './en'
import { es } from './es'

export const LANGUAGES = { en: 'English', es: 'Español' } as const
export type Language = keyof typeof LANGUAGES

const ALL: Record<Language, Texts> = { en, es }

/**
 * The script in index.html already chose the language before anything was drawn: the saved one or, on the
 * first visit, Spanish if the browser is in Spanish and English for everybody else.
 */
export let language: Language = typeof document !== 'undefined' && document.documentElement.lang === 'es' ? 'es' : 'en'

/** The texts in the current language. Read it while drawing, never keep a copy. */
export let t: Texts = ALL[language]

let redraw = () => {}

export function setLanguage(l: Language): void {
  language = l
  t = ALL[l]
  if (typeof document === 'undefined') return
  document.documentElement.lang = l
  document.querySelector('link[rel=manifest]')?.setAttribute('href', `./manifest.${l}.webmanifest`)
  setPreference('language', l)
  redraw()
}

/** Redraws the whole app when the language changes, without losing what is on screen. */
export function useLanguage(): Language {
  const [current, setCurrent] = useState(language)
  useEffect(() => {
    redraw = () => setCurrent(language)
  }, [])
  return current
}

export const formatNumber = (n: number, decimals = 0) => n.toLocaleString(t.locale, { maximumFractionDigits: decimals })
export const formatDay = (time: number) => new Date(time).toLocaleDateString(t.locale, { day: 'numeric', month: 'short' })
export const scoreInWords = (s: Score) => t.words.score(s.bulls, s.cows)
/** Digits one by one, so a screen reader does not say "one thousand…". */
export const spell = (n: string) => [...n].join(' ')
