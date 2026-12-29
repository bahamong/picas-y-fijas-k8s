import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks'
import type { Size } from '../game/number'
import { t } from '../i18n'
import { announce } from './announcer'

type Cells = (string | null)[]
interface State {
  cells: Cells
  /** Selected cell. */
  at: number
  /** Digit typed twice, to warn about it. */
  repeated: string | null
}
type Action = { do: 'type'; d: string } | { do: 'erase' } | { do: 'select'; i: number } | { do: 'fill'; cells: Cells }

const empty = (size: number): State => ({ cells: Array<null>(size).fill(null), at: 0, repeated: null })

function step(s: State, a: Action): State {
  switch (a.do) {
    case 'type': {
      if (s.cells.includes(a.d)) {
        if (s.cells[s.at] === a.d) return { ...s, at: Math.min(s.at + 1, s.cells.length - 1), repeated: null }
        return { ...s, repeated: a.d }
      }
      const cells = s.cells.slice()
      cells[s.at] = a.d
      const next = cells.indexOf(null, s.at)
      const free = next >= 0 ? next : cells.indexOf(null)
      return { cells, at: free >= 0 ? free : Math.min(s.at + 1, cells.length - 1), repeated: null }
    }
    case 'erase': {
      const cells = s.cells.slice()
      let i = s.at
      if (cells[i] === null) while (i > 0 && cells[i] === null) i--
      cells[i] = null
      return { cells, at: i, repeated: null }
    }
    case 'select':
      return { ...s, at: a.i, repeated: null }
    case 'fill':
      return { cells: a.cells, at: a.cells.includes(null) ? a.cells.indexOf(null) : a.cells.length - 1, repeated: null }
  }
}

export interface Entry extends State {
  size: Size
  /** The number, once every cell is filled in. */
  complete: string | null
  type(d: string): void
  erase(): void
  select(i: number): void
  fill(n: string): void
  clear(): void
  submit(): void
  mark?: ((d: string) => void) | undefined
}

interface Options {
  active?: boolean
  onSubmit(n: string): void
  /** Shift + digit: marks the digit in the notes. */
  onMark?: (d: string) => void
}

/** The number being typed, physical keyboard included. */
export function useEntry(size: Size, { active = true, onSubmit, onMark }: Options): Entry {
  const [current, dispatch] = useReducer(step, size, empty)
  const state = current.cells.length === size ? current : empty(size)
  const complete = state.cells.includes(null) ? null : state.cells.join('')

  useEffect(() => {
    if (current.cells.length !== size) dispatch({ do: 'fill', cells: Array<null>(size).fill(null) })
  }, [size])
  useEffect(() => {
    if (current.repeated) announce(t.entry.repeated(current.repeated))
  }, [current.repeated])

  const entry: Entry = {
    ...state,
    size,
    complete,
    type: (d) => dispatch({ do: 'type', d }),
    erase: () => dispatch({ do: 'erase' }),
    select: (i) => dispatch({ do: 'select', i }),
    fill: (n) => dispatch({ do: 'fill', cells: [...n] }),
    clear: () => dispatch({ do: 'fill', cells: Array<null>(size).fill(null) }),
    submit: () => {
      if (complete) onSubmit(complete)
      else announce(t.entry.missing(size))
    },
    mark: onMark,
  }

  const latest = useRef({ entry, active })
  latest.current = { entry, active }
  useLayoutEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const { entry: e, active } = latest.current
      if (!active || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const on = ev.target as HTMLElement
      if (on.closest?.('input, textarea, select')) return
      const d = /^(?:Digit|Numpad)(\d)$/.exec(ev.code)?.[1] ?? (/^\d$/.test(ev.key) ? ev.key : undefined)
      if (d) {
        if (ev.shiftKey && e.mark && !/^\d$/.test(ev.key)) e.mark(d)
        else e.type(d)
      } else if (ev.key === 'Backspace') e.erase()
      else if (ev.key === 'ArrowLeft' && e.at > 0) e.select(e.at - 1)
      else if (ev.key === 'ArrowRight' && e.at < e.size - 1) e.select(e.at + 1)
      else if (ev.key === 'Enter' && (!on.closest?.('button, a, summary') || (e.complete && on.closest('.key, .cell')))) e.submit()
      else return
      ev.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])
  return entry
}
