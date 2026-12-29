import { isNumber, isSize, random, tryNumber, type Guess, type Size } from './number'

export type Side = 0 | 1

/** Turn-based game: each side tries to guess the other's number. */
export interface Duel {
  size: Size
  secrets: [string, string]
  guesses: [Guess[], Guess[]]
  starts: Side
  /** Who won, or who was left as the winner because the other side gave up. */
  winner: Side | null
}

export const other = (s: Side): Side => (s === 0 ? 1 : 0)

export function newDuel(size: Size, secrets: [string, string], starts: Side = random(2) as Side): Duel {
  return { size, secrets, guesses: [[], []], starts, winner: null }
}

export function turnOf(d: Duel): Side | null {
  if (d.winner !== null) return null
  const [a, b] = d.guesses
  return a.length === b.length ? d.starts : other(d.starts)
}

export function play(d: Duel, side: Side, n: string): Duel {
  if (turnOf(d) !== side || !isNumber(n, d.size)) return d
  const guess = tryNumber(d.secrets[other(side)], n)
  const guesses: Duel['guesses'] = [d.guesses[0], d.guesses[1]]
  guesses[side] = [...guesses[side], guess]
  return { ...d, guesses, winner: guess.bulls === d.size ? side : null }
}

export function giveUp(d: Duel, side: Side): Duel {
  return d.winner === null ? { ...d, winner: other(side) } : d
}

export function areGuesses(x: unknown, size: Size): x is Guess[] {
  return (
    Array.isArray(x) &&
    x.length < 500 &&
    x.every((g) => g && isNumber(g.n, size) && Number.isInteger(g.bulls) && Number.isInteger(g.cows))
  )
}

/** Checks that a saved duel is well formed. */
export function isDuel(x: unknown): x is Duel {
  const d = x as Duel
  if (!d || !isSize(d.size) || !Array.isArray(d.secrets) || !Array.isArray(d.guesses)) return false
  if (!d.secrets.every((s) => isNumber(s, d.size)) || d.secrets.length !== 2) return false
  if (d.guesses.length !== 2 || !d.guesses.every((l) => areGuesses(l, d.size))) return false
  if (![0, 1].includes(d.starts) || ![0, 1, null].includes(d.winner)) return false
  const extra = d.guesses[d.starts].length - d.guesses[other(d.starts)].length
  return extra === 0 || extra === 1
}
