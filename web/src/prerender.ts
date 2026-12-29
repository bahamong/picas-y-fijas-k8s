import { h } from 'preact'
import { renderToString } from 'preact-render-to-string'
import { LANGUAGES, setLanguage, type Language } from './i18n'
import { Home } from './screens/home'

/** The home page as HTML, once per language. Only used when building the site (tools/prerender.mjs). */
export const prerender = () =>
  (Object.keys(LANGUAGES) as Language[]).map((l) => {
    setLanguage(l)
    return `<div lang="${l}">${renderToString(h(Home, {}))}</div>`
  })
