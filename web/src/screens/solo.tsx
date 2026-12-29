import { useState } from 'preact/hooks'
import { dateOf } from '../game/daily'
import { areGuesses } from '../game/duel'
import { isNotes, NO_NOTES, type Notes } from '../game/notes'
import { isNumber, isSize, randomNumber, tryNumber, type Guess, type Size } from '../game/number'
import { read, write } from '../data/storage'
import { useStored } from '../data/hooks'
import { addStat } from '../data/stats'
import { announce } from '../components/announcer'
import { Circled, Confirm, Heading, SizeChoices } from '../components/common'
import { scoreInWords, spell, t } from '../i18n'
import { Board, HintsSwitch } from './board'

export interface SoloGame {
  size: Size
  secret: string
  guesses: Guess[]
  notes: Notes
  gaveUp: boolean
}

export const isSoloGame = (x: unknown): x is SoloGame => {
  const g = x as SoloGame
  return !!g && isSize(g.size) && isNumber(g.secret, g.size) && areGuesses(g.guesses, g.size) && isNotes(g.notes) && typeof g.gaveUp === 'boolean'
}

const newGame = (size: Size): SoloGame => ({ size, secret: randomNumber(size), guesses: [], notes: NO_NOTES, gaveUp: false })

export const solved = (guesses: readonly Guess[], size: number) => guesses.at(-1)?.bulls === size

export function announceGuess(g: Guess, size: number) {
  announce(g.bulls === size ? t.solo.announce(spell(g.n)) : t.words.said(spell(g.n), scoreInWords(g)))
}

export function Solo() {
  const [size, setSize] = useState<Size>(() => read('size', isSize) ?? 4)
  const [game, setGame] = useStored(`solo:${size}`, isSoloGame, () => newGame(size))
  const won = solved(game.guesses, size)

  const record = (won: boolean, count: number) => addStat({ mode: 'solo', size, count, won, date: dateOf(new Date()) })

  return (
    <main class="page">
      <Heading title={t.solo.title} />
      <div class="settings-row">
        <SizeChoices
          value={size}
          onChange={(s) => {
            write('size', s)
            setSize(s)
          }}
        />
        <HintsSwitch />
      </div>
      <Board
        key={size}
        size={size}
        guesses={game.guesses}
        notes={game.notes}
        over={won || game.gaveUp}
        withHints
        onNotes={(notes) => setGame({ ...game, notes })}
        onGuess={(n) => {
          const g = tryNumber(game.secret, n)
          setGame({ ...game, guesses: [...game.guesses, g] })
          announceGuess(g, size)
          if (g.bulls === size) record(true, game.guesses.length + 1)
        }}
        foot={
          game.guesses.length > 0 && (
            <Confirm
              text={t.common.giveUp}
              question={t.common.sureShow}
              onConfirm={() => {
                setGame({ ...game, gaveUp: true })
                record(false, game.guesses.length)
              }}
            />
          )
        }
        final={
          <section class="final">
            <h2>{won ? t.common.gotIt : t.common.itWas}</h2>
            <Circled n={game.secret} solved={won} />
            <p>{won ? t.common.inGuesses(game.guesses.length) : t.solo.nextTime}</p>
            <div class="row">
              <button type="button" class="button primary" onClick={() => setGame(newGame(size))}>
                {t.common.playAgain}
              </button>
              <a class="button secondary" href="#/stats">
                {t.solo.seeStats}
              </a>
            </div>
            <p class="help">{t.solo.leftHelp}</p>
          </section>
        }
      />
    </main>
  )
}
