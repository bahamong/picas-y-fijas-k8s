import { useState } from 'preact/hooks'
import { cleanName } from '../game/link'
import { giveUp, isDuel, newDuel, other, play, turnOf, type Duel, type Side } from '../game/duel'
import { isSize, review, type Size } from '../game/number'
import { useStored } from '../data/hooks'
import { announce } from '../components/announcer'
import { Circled, Confirm, Heading, NameField, PickNumber, SizeChoices } from '../components/common'
import { useEntry } from '../components/entry'
import { Keypad } from '../components/keypad'
import { scoreInWords, t } from '../i18n'
import { DuelTable } from './duel-table'

interface PairGame {
  /** Empty when they did not write one: then they are "Player 1" and "Player 2". */
  names: [string, string]
  size: Size
  duel: Duel | null
}

export const isPairGame = (x: unknown): x is PairGame => {
  const g = x as PairGame
  return !!g && Array.isArray(g.names) && g.names.length === 2 && g.names.every((n) => typeof n === 'string') && isSize(g.size) && (g.duel === null || isDuel(g.duel))
}

const nameOf = (names: [string, string], i: Side) => names[i] || t.pair.player(i + 1)

/** Two people with a single phone. Guesses stay visible; only the secret numbers are covered. */
export function PairScreen() {
  const [game, setGame] = useStored('pair', isPairGame, (): PairGame => ({ names: ['', ''], size: 4, duel: null }))
  const [phase, setPhase] = useState<'names' | 'first' | 'pass' | 'second'>('names')
  const [firstNumber, setFirstNumber] = useState('')
  const [sameName, setSameName] = useState(false)
  if (game.duel) return <Playing game={game} duel={game.duel} setGame={setGame} />
  const a = nameOf(game.names, 0)
  const b = nameOf(game.names, 1)

  return (
    <main class="page">
      <Heading title={t.pair.title} />
      {phase === 'names' && (
        <form
          class="pick"
          onSubmit={(e) => {
            e.preventDefault()
            const names: [string, string] = [cleanName(game.names[0]), cleanName(game.names[1])]
            if (nameOf(names, 0).toLowerCase() === nameOf(names, 1).toLowerCase()) return setSameName(true)
            setGame({ ...game, names })
            setPhase('first')
          }}
        >
          <NameField label={t.pair.first} value={game.names[0]} onChange={(x) => setGame({ ...game, names: [x, game.names[1]] })} />
          <NameField
            label={t.pair.second}
            value={game.names[1]}
            error={sameName ? t.pair.sameName : null}
            onChange={(x) => {
              setSameName(false)
              setGame({ ...game, names: [game.names[0], x] })
            }}
          />
          <SizeChoices value={game.size} onChange={(size) => setGame({ ...game, size })} />
          <button class="button primary">{t.pair.choose}</button>
        </form>
      )}
      {phase === 'first' && (
        <PickNumber
          key="1"
          size={game.size}
          help={t.pair.secret(a, b)}
          action={t.pair.save}
          onReady={(n) => {
            setFirstNumber(n)
            setPhase('pass')
          }}
        />
      )}
      {phase === 'pass' && (
        <section class="pick handover">
          <h2>{t.pair.passTo(b)}</h2>
          <p>{t.pair.hidden(a)}</p>
          <button type="button" class="button primary" onClick={() => setPhase('second')}>
            {t.pair.iAm(b)}
          </button>
        </section>
      )}
      {phase === 'second' && (
        <PickNumber
          key="2"
          size={game.size}
          help={t.pair.secret(b, a)}
          action={t.pair.start}
          onReady={(n) => {
            setPhase('names')
            setGame({ ...game, duel: newDuel(game.size, [firstNumber, n]) })
          }}
        />
      )}
    </main>
  )
}

function Playing({ game, duel, setGame }: { game: PairGame; duel: Duel; setGame: (g: PairGame) => void }) {
  const turn = turnOf(duel)
  const over = duel.winner !== null
  const name = (i: Side) => nameOf(game.names, i)
  const entry = useEntry(duel.size, {
    active: turn !== null,
    onSubmit(n) {
      if (turn === null) return
      const d = play(duel, turn, n)
      entry.clear()
      announce(`${scoreInWords(d.guesses[turn].at(-1)!)}. ${d.winner === null ? t.pair.nextTurn(name(other(turn))) : `${t.common.won(name(turn))}.`}`)
      setGame({ ...game, duel: d })
    },
  })
  const winner = duel.winner ?? 0
  const loser = other(winner)
  const gotIt = duel.guesses[winner].at(-1)?.bulls === duel.size
  const column = (i: Side) => ({ name: name(i), guesses: duel.guesses[i], left: over ? review(duel.size, duel.guesses[i]) : undefined })

  return (
    <main class="page">
      <Heading title={t.pair.title} />
      <DuelTable size={duel.size} active={turn} entry={entry} columns={[column(0), column(1)]}>
        {over ? (
          <section class="final">
            <h2>{t.common.won(name(winner))}</h2>
            <Circled n={duel.secrets[loser]} solved={gotIt} />
            <p>
              {gotIt ? t.pair.got(name(loser), duel.guesses[winner].length) : t.pair.gaveUp(name(loser))} {t.pair.otherNumber(name(winner), duel.secrets[winner])}
            </p>
            <button type="button" class="button primary" onClick={() => setGame({ ...game, duel: null })}>
              {t.common.playAgain}
            </button>
          </section>
        ) : (
          <>
            <p class="turn">
              {t.common.turnOf} <strong>{name(turn!)}</strong>
            </p>
            <div class="foot">
              <Confirm text={t.pair.end} question={t.pair.sureEnd(name(turn!))} onConfirm={() => setGame({ ...game, duel: giveUp(duel, turn!) })} />
            </div>
            <Keypad entry={entry} action={t.keypad.guess} />
          </>
        )}
      </DuelTable>
    </main>
  )
}
