import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { markDigit, type Notes } from '../game/notes'
import { t } from '../i18n'
import type { Entry } from './entry'

interface Props {
  entry: Entry
  action: string
  notes?: Notes
  onNotes?: (n: Notes) => void
  extra?: ComponentChildren
}

export function Keypad({ entry, action, notes, onNotes, extra }: Props) {
  const [pencil, setPencil] = useState(false)
  const marking = pencil && !!onNotes && notes !== undefined
  const meaning = (note: string) => (note === 'x' ? t.keypad.ruledOut : note === 'o' ? t.keypad.certain : '')
  return (
    <div class="keypad">
      <p class="warning" aria-hidden="true">
        {entry.repeated ? t.entry.repeated(entry.repeated) : marking ? t.keypad.marking : ''}
      </p>
      <div class="keys" role="group" aria-label={marking ? t.keypad.markDigits : t.common.digits}>
        {[...'1234567890'].map((d) => {
          const note = notes?.[Number(d)] ?? '-'
          return (
            <button
              key={d}
              type="button"
              class="key"
              data-note={note}
              data-used={entry.cells.includes(d) || undefined}
              aria-label={d + meaning(note)}
              onClick={() => (marking ? onNotes!(markDigit(notes!, d)) : entry.type(d))}
            >
              <span>{d}</span>
            </button>
          )
        })}
      </div>
      <div class="actions">
        {onNotes && (
          <button type="button" class="button secondary" aria-pressed={pencil} onClick={() => setPencil(!pencil)}>
            {t.keypad.crossOut}
          </button>
        )}
        {extra}
        <button type="button" class="button secondary" onClick={entry.erase}>
          {t.keypad.erase}
        </button>
        <button type="button" class="button primary" aria-disabled={!entry.complete} onClick={entry.submit}>
          {action}
        </button>
      </div>
    </div>
  )
}
