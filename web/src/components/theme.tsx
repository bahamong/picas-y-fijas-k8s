import { useState } from 'preact/hooks'
import { setPreference } from '../data/storage'
import { t } from '../i18n'

export type Theme = 'auto' | 'light' | 'dark'

export function currentTheme(): Theme {
  const theme = typeof document === 'undefined' ? undefined : document.documentElement.dataset.theme
  return theme === 'light' || theme === 'dark' ? theme : 'auto'
}

export function setTheme(theme: Theme): void {
  const root = document.documentElement
  // The theme changes in one go, without each button fading on its own.
  root.dataset.switching = ''
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.switching))
  setPreference('theme', theme === 'auto' ? null : theme)
}

function isDark() {
  const theme = currentTheme()
  if (theme !== 'auto') return theme === 'dark'
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
}

/** Quick switch on the home page. The settings screen has every option. */
export function ThemeButton() {
  const [dark, setDark] = useState(isDark)
  return (
    <button
      type="button"
      class="theme"
      onClick={() => {
        setTheme(dark ? 'light' : 'dark')
        setDark(!dark)
      }}
    >
      {dark ? t.settings.light : t.settings.dark}
      <span class="sr-only">{dark ? t.settings.toLight : t.settings.toDark}</span>
    </button>
  )
}
