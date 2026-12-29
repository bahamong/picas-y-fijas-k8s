import { useState } from 'preact/hooks'
import { Choices, Heading } from '../components/common'
import { currentTheme, setTheme, type Theme } from '../components/theme'
import { language, LANGUAGES, setLanguage, t, type Language } from '../i18n'

export function Settings() {
  const [theme, change] = useState<Theme>(currentTheme)
  return (
    <main class="page">
      <Heading title={t.settings.title} />
      <div class="settings">
        <Choices
          title={t.settings.language}
          value={language}
          options={(Object.entries(LANGUAGES) as [Language, string][]).map(([l, name]) => [l, name, l] as const)}
          onChange={setLanguage}
        />
        <Choices
          title={t.settings.theme}
          value={theme}
          options={[
            ['auto', t.settings.auto],
            ['light', t.settings.light],
            ['dark', t.settings.dark],
          ]}
          onChange={(x) => {
            setTheme(x)
            change(x)
          }}
        />
        <p class="help">{t.settings.themeHelp}</p>
        <p class="help">{t.settings.saved}</p>
      </div>
    </main>
  )
}
