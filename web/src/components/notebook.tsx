import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import type { Score, Size } from '../game/number'
import { formatNumber, scoreInWords, spell, t } from '../i18n'
import type { LiveGuess } from '../live/types'
import type { Entry } from './entry'

/** Bulls are filled, cows are hollow. They do not point at a digit: that is for the player to work out. */
export function ScoreMarks({ bulls, cows, fresh }: Score & { fresh?: boolean }) {
  const total = bulls + cows
  return (
    <span class={fresh ? 'score new' : 'score'} role="img" aria-label={scoreInWords({ bulls, cows })}>
      {total === 0 && <i class="none" />}
      {Array.from({ length: total }, (_, i) => (
        <i key={i} class={i < bulls ? 'bull' : 'cow'} style={{ '--i': i }} />
      ))}
    </span>
  )
}

export const Digits = ({ n }: { n: string }) => (
  <span class="digits">
    <span class="sr-only">{spell(n)}</span>
    {[...n].map((c, i) => (
      <b key={i} aria-hidden="true">
        {c}
      </b>
    ))}
  </span>
)

interface SheetProps {
  title: string
  size: Size
  guesses: readonly LiveGuess[]
  /** How many numbers were left after each guess (shown at the end). */
  left?: readonly number[] | undefined
  entry?: Entry | null | undefined
  children?: ComponentChildren
}

/** The lines of the game. A new guess is written on the next line. */
export function Sheet({ title, size, guesses, left, entry, children }: SheetProps) {
  const first = useRef(guesses.length)
  if (guesses.length < first.current) first.current = guesses.length
  const end = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (guesses.length > 3) end.current?.scrollIntoView({ block: 'nearest' })
  }, [guesses.length])
  return (
    <section class="sheet" data-size={size} aria-label={title}>
      {guesses.length > 0 && (
        <ol>
          {guesses.map((g, i) => (
            <li key={i} class="line">
              <span class="order" aria-hidden="true">
                {i + 1}
              </span>
              <Digits n={g.n} />
              {g.bulls === undefined ? (
                <span class="score pending" role="img" aria-label={t.entry.waiting} />
              ) : (
                <ScoreMarks bulls={g.bulls} cows={g.cows!} fresh={i >= first.current && i === guesses.length - 1} />
              )}
              {left?.[i] !== undefined && (
                <span class="left">
                  <span>{t.entry.left(left[i]!)}</span> {formatNumber(left[i]!)}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {entry && <EntryLine entry={entry} order={guesses.length + 1} />}
      {children}
      <div ref={end} class="sheet-end" />
    </section>
  )
}

export function EntryLine({ entry, order, label = t.entry.yourGuess }: { entry: Entry; order?: number; label?: string }) {
  return (
    <div class="line entry" role="group" aria-label={label} data-size={entry.size}>
      {order && (
        <span class="order" aria-hidden="true">
          {order}
        </span>
      )}
      <span class="digits">
        {entry.cells.map((c, i) => (
          <button key={i} type="button" class="cell" aria-pressed={i === entry.at} aria-label={t.entry.cell(i + 1, c)} onClick={() => entry.select(i)}>
            {c}
          </button>
        ))}
      </span>
    </div>
  )
}
