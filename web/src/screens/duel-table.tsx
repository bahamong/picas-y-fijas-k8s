import type { ComponentChildren } from 'preact'
import type { Size } from '../game/number'
import type { LiveGuess } from '../live/types'
import type { Entry } from '../components/entry'
import { Sheet } from '../components/notebook'
import { t } from '../i18n'

interface Column {
  /** null for the person using this device. */
  name: string | null
  guesses: readonly LiveGuess[]
  left?: readonly number[] | undefined
  /** Text on the next line when it is their turn and they do not type here. */
  waiting?: string | undefined
}

interface Props {
  size: Size
  columns: [Column, Column]
  /** Whose turn it is. */
  active: 0 | 1 | null
  /** Typed in the active column. */
  entry: Entry | null
  above?: ComponentChildren
  children: ComponentChildren
}

/** Two columns, the way it is played on paper. */
export function DuelTable({ size, columns, active, entry, above, children }: Props) {
  return (
    <div class="table duel">
      <div class="columns">
        {above}
        {columns.map((c, i) => (
          <div key={i} class="column">
            <h2>{c.name ?? t.common.you}</h2>
            <Sheet
              title={c.name === null ? t.common.yourGuesses : t.common.guessesOf(c.name)}
              size={size}
              guesses={c.guesses}
              left={c.left}
              entry={active === i ? entry : null}
            >
              {active === i && !entry && c.waiting && <p class="turn-wait">{c.waiting}</p>}
            </Sheet>
          </div>
        ))}
      </div>
      <div class="side">{children}</div>
    </div>
  )
}
