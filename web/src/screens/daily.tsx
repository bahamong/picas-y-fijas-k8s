import { useEffect, useState } from 'preact/hooks'
import { dailyNumber, dateOf, isDate, ordinal, shareText, streak } from '../game/daily'
import { areGuesses } from '../game/duel'
import { isNotes, NO_NOTES, type Notes } from '../game/notes'
import { tryNumber, type Guess } from '../game/number'
import { useStored } from '../data/hooks'
import { addStat, readStats } from '../data/stats'
import { Circled, Confirm, Heading, Share } from '../components/common'
import { t } from '../i18n'
import { addressOf } from '../routes'
import { announceGuess, solved } from './solo'
import { Board } from './board'

export interface DailyGame {
  date: string
  guesses: Guess[]
  notes: Notes
  gaveUp: boolean
}

export const isDailyGame = (x: unknown): x is DailyGame => {
  const g = x as DailyGame
  return !!g && isDate(g.date) && areGuesses(g.guesses, 4) && isNotes(g.notes) && typeof g.gaveUp === 'boolean'
}

const newGame = (date: string): DailyGame => ({ date, guesses: [], notes: NO_NOTES, gaveUp: false })

export const currentStreak = () => streak(new Set(readStats().filter((s) => s.mode === 'daily' && s.won).map((s) => s.date)), dateOf(new Date()))

function useToday() {
  const [today, setToday] = useState(() => dateOf(new Date()))
  useEffect(() => {
    const look = () => setToday(dateOf(new Date()))
    const timer = setInterval(look, 30_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])
  return today
}

export function Daily() {
  const today = useToday()
  const [saved, setGame] = useStored('daily', isDailyGame, () => newGame(today))
  const isOver = (g: DailyGame) => g.gaveUp || solved(g.guesses, 4)
  const [openedWith] = useState(saved.date === today || (saved.guesses.length > 0 && !isOver(saved)) ? saved.date : null)

  // If midnight comes in the middle of a game, the one that was open can still be finished.
  const halfDone = saved.date === openedWith && saved.guesses.length > 0
  const game = saved.date === today || halfDone ? saved : newGame(today)

  const secret = dailyNumber(game.date)
  const won = solved(game.guesses, 4)
  const number = ordinal(game.date)
  const days = currentStreak()

  return (
    <main class="page">
      <Heading title={t.daily.title} />
      <p class="help subtitle">
        {t.daily.about(number)}
        {game.date !== today && t.daily.old}
      </p>
      <Board
        key={game.date}
        size={4}
        guesses={game.guesses}
        notes={game.notes}
        over={isOver(game)}
        onNotes={(notes) => setGame({ ...game, notes })}
        onGuess={(n) => {
          const g = tryNumber(secret, n)
          setGame({ ...game, guesses: [...game.guesses, g] })
          announceGuess(g, 4)
          if (g.bulls === 4) addStat({ mode: 'daily', size: 4, count: game.guesses.length + 1, won: true, date: game.date })
        }}
        foot={
          game.guesses.length > 0 && (
            <Confirm
              text={t.common.giveUp}
              question={t.common.sureShow}
              onConfirm={() => {
                setGame({ ...game, gaveUp: true })
                addStat({ mode: 'daily', size: 4, count: game.guesses.length, won: false, date: game.date })
              }}
            />
          )
        }
        final={
          <section class="final">
            <h2>{won ? t.common.gotIt : t.common.itWas}</h2>
            <Circled n={secret} solved={won} />
            <p>
              {won && `${t.common.inGuesses(game.guesses.length)} `}
              {days > 1 && t.daily.streak(days)}
              {game.date === today && t.daily.tomorrow}
            </p>
            {game.date !== today && (
              <button type="button" class="button primary" onClick={() => setGame(newGame(today))}>
                {t.daily.playToday}
              </button>
            )}
            {won && <Share url={addressOf('daily')} text={shareText(t.daily.share(number, game.guesses.length), game.guesses, addressOf('daily'))} />}
            <a class="link" href="#/solo">
              {t.daily.keepPlaying}
            </a>
          </section>
        }
      />
    </main>
  )
}
