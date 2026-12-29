import { createContext, type ComponentChildren } from 'preact'
import { useContext, useMemo } from 'preact/hooks'
import { markDigit, type Notes } from '../game/notes'
import { fits, possible, review, type Guess, type Size } from '../game/number'
import { useHints } from '../data/hooks'
import { useEntry } from '../components/entry'
import { Sheet } from '../components/notebook'
import { Keypad } from '../components/keypad'
import { formatNumber, t } from '../i18n'

interface Props {
  size: Size
  guesses: readonly Guess[]
  notes: Notes
  over: boolean
  onGuess: (n: string) => void
  onNotes: (n: Notes) => void
  /** Challenges have no hints, so everybody plays on equal terms. */
  withHints?: boolean
  /** What is shown at the end, instead of the keypad. */
  final: ComponentChildren
  foot?: ComponentChildren
}

/** One person guessing a number: used for solo games, the number of the day and challenges. */
export function Board({ size, guesses, notes, over, onGuess, onNotes, withHints, final, foot }: Props) {
  const entry = useEntry(size, {
    active: !over,
    onSubmit(n) {
      entry.clear()
      onGuess(n)
    },
    onMark: (d) => onNotes(markDigit(notes, d)),
  })
  const left = useMemo(() => (over ? review(size, guesses) : undefined), [over, size, guesses])
  return (
    <div class="table">
      <Sheet title={t.common.yourGuesses} size={size} guesses={guesses} left={left} entry={over ? null : entry}>
        {!over && withHints && <Hints size={size} guesses={guesses} typed={entry.complete} />}
      </Sheet>
      <div class="side">
        {!over && foot && <div class="foot">{foot}</div>}
        {over ? final : <Keypad entry={entry} action={t.keypad.guess} notes={notes} onNotes={onNotes} />}
      </div>
    </div>
  )
}

export function Hints({ size, guesses, typed }: { size: Size; guesses: readonly Guess[]; typed: string | null }) {
  const [on] = useContext(HintsContext)
  const left = useMemo(() => (on ? possible(size, guesses).length : 0), [on, size, guesses])
  if (!on) return null
  const repeated = typed && guesses.some((g) => g.n === typed)
  return (
    <p class="hint" role="status">
      {repeated ? t.hints.repeated : typed && !fits(typed, guesses) ? t.hints.contradicts : t.hints.left(left, formatNumber(left))}
    </p>
  )
}

const HintsContext = createContext<[boolean, (x: boolean) => void]>([false, () => {}])
export function HintsProvider({ children }: { children: ComponentChildren }) {
  return <HintsContext.Provider value={useHints()}>{children}</HintsContext.Provider>
}

export function HintsSwitch() {
  const [on, setOn] = useContext(HintsContext)
  return (
    <label class="switch">
      <input type="checkbox" role="switch" checked={on} onChange={() => setOn(!on)} />
      <span>{t.hints.label}</span>
    </label>
  )
}
