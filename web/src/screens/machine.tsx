import { useEffect, useRef, useState } from 'preact/hooks'
import { dateOf } from '../game/daily'
import { giveUp, isDuel, newDuel, play, turnOf, type Duel } from '../game/duel'
import { LEVELS, type Level } from '../game/machine'
import { isNotes, markDigit, NO_NOTES, type Notes } from '../game/notes'
import { isSize, randomNumber, review, type Size } from '../game/number'
import { Thinker } from '../game/thinker'
import { useStored } from '../data/hooks'
import { addStat } from '../data/stats'
import { announce } from '../components/announcer'
import { Choices, Circled, Confirm, Heading, MyNumber, PickNumber, SizeChoices } from '../components/common'
import { useEntry } from '../components/entry'
import { Keypad } from '../components/keypad'
import { scoreInWords, spell, t } from '../i18n'
import { Hints, HintsSwitch } from './board'
import { DuelTable } from './duel-table'

interface MachineGame {
  duel: Duel | null
  level: Level
  size: Size
  notes: Notes
}

export const isMachineGame = (x: unknown): x is MachineGame => {
  const g = x as MachineGame
  return !!g && (g.duel === null || isDuel(g.duel)) && LEVELS.includes(g.level) && isSize(g.size) && isNotes(g.notes)
}

export function MachineScreen() {
  const [game, setGame] = useStored('machine', isMachineGame, (): MachineGame => ({ duel: null, level: 'medium', size: 4, notes: NO_NOTES }))
  if (game.duel) return <Playing game={game} duel={game.duel} setGame={setGame} />
  return (
    <main class="page">
      <Heading title={t.machine.title} />
      <PickNumber
        key={game.size}
        size={game.size}
        help={t.machine.help}
        action={t.machine.start}
        onReady={(n) => setGame({ ...game, notes: NO_NOTES, duel: newDuel(game.size, [n, randomNumber(game.size)]) })}
      >
        <div class="settings-row">
          <Choices title={t.machine.level} value={game.level} options={LEVELS.map((l) => [l, t.machine.levels[l]] as const)} onChange={(level) => setGame({ ...game, level })} />
          <SizeChoices value={game.size} onChange={(size) => setGame({ ...game, size })} />
        </div>
        <p class="help">{t.machine.details[game.level]}</p>
      </PickNumber>
    </main>
  )
}

function Playing({ game, duel, setGame }: { game: MachineGame; duel: Duel; setGame: (g: MachineGame) => void }) {
  const turn = turnOf(duel)
  const over = duel.winner !== null
  const thinker = useRef<Thinker | null>(null)
  const latest = useRef(game)
  latest.current = game
  const [slow, setSlow] = useState(false)

  const record = (d: Duel, won: boolean) => addStat({ mode: 'machine', size: d.size, count: d.guesses[0].length, won, date: dateOf(new Date()) })

  useEffect(() => () => thinker.current?.close(), [])
  useEffect(() => {
    if (turn !== 1) return
    let alive = true
    const machine = (thinker.current ??= new Thinker())
    const pause = new Promise((r) => setTimeout(r, 650))
    const slowTimer = setTimeout(() => setSlow(true), 2500)
    void Promise.all([machine.ask(duel.size, duel.guesses[1], game.level), pause]).then(([n]) => {
      clearTimeout(slowTimer)
      if (!alive) return
      const d = play(duel, 1, n)
      const g = d.guesses[1].at(-1)!
      announce(t.machine.tried(spell(g.n), scoreInWords(g), d.winner === 1))
      if (d.winner === 1) record(d, false)
      setSlow(false)
      setGame({ ...latest.current, duel: d })
    })
    return () => {
      alive = false
      clearTimeout(slowTimer)
    }
  }, [turn, duel])

  const entry = useEntry(duel.size, {
    active: turn === 0,
    onSubmit(n) {
      if (turn !== 0) return
      const d = play(duel, 0, n)
      const g = d.guesses[0].at(-1)!
      entry.clear()
      announce(t.words.said(spell(n), scoreInWords(g)) + (d.winner === 0 ? ` ${t.common.youWon}` : ''))
      if (d.winner === 0) record(d, true)
      setGame({ ...game, duel: d })
    },
    onMark: (d) => setGame({ ...game, notes: markDigit(game.notes, d) }),
  })
  const won = duel.winner === 0
  const leftFor = (i: 0 | 1) => (over ? review(duel.size, duel.guesses[i]) : undefined)

  return (
    <main class="page">
      <Heading title={t.machine.title} />
      <DuelTable
        size={duel.size}
        active={turn}
        entry={turn === 0 ? entry : null}
        columns={[
          { name: null, guesses: duel.guesses[0], left: leftFor(0) },
          { name: t.machine.name, guesses: duel.guesses[1], left: leftFor(1), waiting: slow ? t.machine.stillThinking : t.machine.thinking },
        ]}
        above={
          <div class="settings-row">
            <MyNumber n={duel.secrets[0]} />
            {!over && <HintsSwitch />}
          </div>
        }
      >
        {over ? (
          <section class="final">
            <h2>{won ? t.common.youWon : t.machine.won}</h2>
            <Circled n={duel.secrets[1]} solved={won} />
            <p>
              {won
                ? t.machine.youGotIt(duel.guesses[0].length)
                : t.machine.thatWasIt + (duel.guesses[1].at(-1)?.bulls === duel.size ? t.machine.itGotYours(duel.guesses[1].length) : '')}
            </p>
            <button type="button" class="button primary" onClick={() => setGame({ ...game, duel: null, notes: NO_NOTES })}>
              {t.common.playAgain}
            </button>
          </section>
        ) : (
          <>
            <Hints size={duel.size} guesses={duel.guesses[0]} typed={entry.complete} />
            <div class="foot">
              <Confirm
                text={t.common.giveUp}
                question={t.common.sureGiveUp}
                onConfirm={() => {
                  if (duel.guesses[0].length) {
                    record(duel, false)
                    setGame({ ...game, duel: giveUp(duel, 0) })
                  } else {
                    setGame({ ...game, duel: null })
                  }
                }}
              />
            </div>
            <Keypad entry={entry} action={t.keypad.guess} notes={game.notes} onNotes={(notes) => setGame({ ...game, notes })} />
          </>
        )}
      </DuelTable>
    </main>
  )
}
