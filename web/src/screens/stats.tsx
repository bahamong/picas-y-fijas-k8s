import { useState } from 'preact/hooks'
import { canStore, forgetAll } from '../data/storage'
import { MODES, readStats, SLOTS, summarize, type Mode } from '../data/stats'
import type { Size } from '../game/number'
import { Choices, Confirm, Heading, SizeChoices } from '../components/common'
import { formatNumber, t } from '../i18n'
import { currentStreak } from './daily'

export function StatsScreen() {
  const [all, setAll] = useState(readStats)
  const last = all.at(-1)
  const [mode, setMode] = useState<Mode>(last?.mode ?? 'solo')
  const [chosenSize, setSize] = useState<Size>(last?.size ?? 4)
  const size = mode === 'daily' ? 4 : chosenSize
  const r = summarize(all.filter((s) => s.mode === mode && s.size === size))
  const top = Math.max(1, ...r.spread)

  return (
    <main class="page">
      <Heading title={t.stats.title} />
      <div class="settings-row">
        <Choices title={t.stats.mode} value={mode} options={MODES.map((m) => [m, t.stats.modes[m]] as const)} onChange={setMode} />
        {mode !== 'daily' && <SizeChoices value={chosenSize} onChange={setSize} />}
      </div>
      {r.played === 0 ? (
        <section class="empty">
          <p>{t.stats.empty}</p>
          <a class="button primary" href={'#/' + mode}>
            {t.home.play}
          </a>
        </section>
      ) : (
        <section class="stats">
          <dl>
            <div>
              <dt>{t.stats.played}</dt>
              <dd>{r.played}</dd>
            </div>
            <div>
              <dt>{mode === 'machine' || mode === 'live' ? t.stats.won : t.stats.solved}</dt>
              <dd>{r.won}</dd>
            </div>
            <div>
              <dt>{t.stats.best}</dt>
              <dd>{r.best ?? '–'}</dd>
            </div>
            <div>
              <dt>{t.stats.average}</dt>
              <dd>{r.average === null ? '–' : formatNumber(r.average, 1)}</dd>
            </div>
            {mode === 'daily' && (
              <div>
                <dt>{t.stats.streak}</dt>
                <dd>{currentStreak()}</dd>
              </div>
            )}
          </dl>
          {r.won > 0 && (
            <>
              <h2>{t.stats.spread}</h2>
              <ol class="spread">
                {r.spread.map((n, i) => (
                  <li key={i} aria-label={t.stats.bar(i + 1, i + 1 === SLOTS, n)}>
                    <span aria-hidden="true">
                      {i + 1}
                      {i + 1 === SLOTS && '+'}
                    </span>
                    <i aria-hidden="true" style={{ '--p': n / top }} data-zero={n === 0 || undefined} />
                    <span aria-hidden="true">{n || ''}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}
      {!canStore && <p class="network-note">{t.stats.cannotSave}</p>}
      {all.length > 0 && (
        <Confirm
          text={t.stats.delete}
          question={t.stats.sureDelete}
          onConfirm={() => {
            forgetAll()
            setAll([])
          }}
        />
      )}
    </main>
  )
}
