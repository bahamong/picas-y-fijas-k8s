import { useEffect } from 'preact/hooks'
import { dateOf } from '../game/daily'
import { read } from '../data/storage'
import { readStats } from '../data/stats'
import { readChallenges, stepOf } from '../data/challenges'
import { Digits, ScoreMarks } from '../components/notebook'
import { ThemeButton } from '../components/theme'
import { language, LANGUAGES, setLanguage, t } from '../i18n'
import { isSoloGame, solved } from './solo'
import { currentStreak, isDailyGame } from './daily'
import { isMachineGame } from './machine'
import { isPairGame } from './pair'

/** What was left pending in each mode. */
function useProgress() {
  const today = dateOf(new Date())
  const saved = read('daily', isDailyGame)
  const daily = saved?.date === today ? saved : null
  const days = currentStreak()
  const solo = [3, 4, 5].some((size) => {
    const g = read(`solo:${size}`, isSoloGame)
    return !!g && g.guesses.length > 0 && !g.gaveUp && !solved(g.guesses, g.size)
  })
  const machine = read('machine', isMachineGame)?.duel
  const pair = read('pair', isPairGame)?.duel
  const pending = readChallenges().filter((c) => stepOf(c) === 'play' || stepOf(c) === 'return').length
  return {
    isNew: readStats().length === 0,
    solo,
    daily: daily && solved(daily.guesses, 4) ? t.home.dailyDone(daily.guesses.length, days) : daily?.guesses.length && !daily.gaveUp ? t.home.dailyHalf : null,
    machine: machine && machine.winner === null ? t.home.unfinished : null,
    pair: pair && pair.winner === null ? t.home.pairUnfinished : null,
    link: pending ? t.home.linkPending(pending) : null,
  }
}

export function Home() {
  const progress = useProgress()
  const title = t.game
  useEffect(() => {
    document.title = title
  }, [title])
  const modes: [string, string, string, string | null][] = [
    ['daily', t.home.daily, t.home.dailyIs, progress.daily],
    ['machine', t.home.machine, t.home.machineIs, progress.machine],
    ['pair', t.home.pair, t.home.pairIs, progress.pair],
    ['link', t.home.link, t.home.linkIs, progress.link],
    ['live', t.home.live, t.home.liveIs, null],
  ]
  const otherLanguage = language === 'en' ? 'es' : 'en'
  return (
    <main class="page home">
      <header class="cover">
        <h1>{title}</h1>
        <div class="cover-links">
          <a class="link" href="#/settings">
            {t.settings.title}
          </a>
          <ThemeButton />
        </div>
      </header>
      <div class="cover-body">
        <section class="example" aria-label={t.home.example}>
          <p>{t.home.intro}</p>
          <div class="line">
            <Digits n="3815" />
            <ScoreMarks bulls={1} cows={2} />
          </div>
          <ul class="legend">
            <li>
              <ScoreMarks bulls={1} cows={0} />
              <span>
                <b>{t.home.bull}</b> {t.home.bullMeans}
              </span>
            </li>
            <li>
              <ScoreMarks bulls={0} cows={1} />
              <span>
                <b>{t.home.cow}</b> {t.home.cowMeans}
              </span>
            </li>
          </ul>
          <div class="row">
            <a class="button primary large" href="#/solo">
              {progress.solo ? t.home.resume : t.home.play}
            </a>
            <a class="link" href="#/how">
              {t.home.how}
            </a>
          </div>
        </section>
        <nav class="modes" aria-label={t.home.otherWays}>
          <ul>
            {modes.map(([route, name, about, pending]) => (
              <li key={route}>
                <a href={'#/' + route}>
                  <strong>{name}</strong>
                  <span>{pending ? <mark>{pending}</mark> : about}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <footer class="footer">
        {!progress.isNew && <a href="#/stats">{t.home.stats}</a>}
        <a href="#/how/data">{t.home.data}</a>
        <a href="https://github.com/bahamong/picas-y-fijas-k8s">{t.home.code}</a>
        <button type="button" class="link" lang={otherLanguage} onClick={() => setLanguage(otherLanguage)}>
          {LANGUAGES[otherLanguage]}
        </button>
      </footer>
    </main>
  )
}
