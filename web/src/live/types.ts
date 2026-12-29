import type { Size } from '../game/number'

/** One of my guesses may still be waiting for the rival to score it. */
export interface LiveGuess {
  n: string
  bulls?: number
  cows?: number
}

export interface LiveState {
  phase: 'waiting' | 'playing' | 'over'
  /** Whether the rival can be reached right now. */
  connected: boolean
  rival: string | null
  size: Size
  myNumber: string
  mine: LiveGuess[]
  theirs: LiveGuess[]
  myTurn: boolean
  won: boolean | null
  byGivingUp: boolean
  /** Known once the game is over. */
  rivalNumber: string | null
  /** null: cannot be checked yet; false: the rival's answers do not match their number. */
  honest: boolean | null
  rivalWantsRematch: boolean
  problem: 'full' | 'version' | 'missing' | null
}

/** What the screen needs, whether there is a direct connection or a server behind it. */
export interface Session {
  readonly state: LiveState
  onChange(f: () => void): () => void
  play(n: string): void
  giveUp(): void
  /** null when this kind of session does not allow a rematch in the same room. */
  rematch: ((number: string) => void) | null
  leave(): void
}
