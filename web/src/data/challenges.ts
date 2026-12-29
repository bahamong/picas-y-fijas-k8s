import { areGuesses } from '../game/duel'
import { compare, type Message } from '../game/link'
import { isNumber, type Guess, type Size } from '../game/number'
import { isNotes, NO_NOTES, type Notes } from '../game/notes'
import { read } from './storage'

/** A challenge by link, as seen from this device. */
export interface Challenge {
  id: string
  /** Whether I started it or it was sent to me. */
  mine: boolean
  rival: string | null
  myNumber: string | null
  theirNumber: string | null
  guesses: Guess[]
  gaveUp: boolean
  /** Guesses the other person needed for my number; 0 if they gave up, null if unknown. */
  theirCount: number | null
  notes: Notes
  /** Last activity. */
  t: number
}

const LIMIT = 40
export const CHALLENGES_KEY = 'challenges'
export const isChallengeList = (x: unknown): x is Challenge[] => Array.isArray(x)

const nullOr = (x: unknown, f: (x: unknown) => boolean) => x === null || f(x)
function isChallenge(c: Challenge): boolean {
  return (
    !!c &&
    typeof c.id === 'string' &&
    typeof c.mine === 'boolean' &&
    nullOr(c.rival, (x) => typeof x === 'string') &&
    nullOr(c.myNumber, (x) => isNumber(x)) &&
    nullOr(c.theirNumber, (x) => isNumber(x)) &&
    (c.theirNumber === null ? Array.isArray(c.guesses) && c.guesses.length === 0 : areGuesses(c.guesses, c.theirNumber.length as Size)) &&
    nullOr(c.theirCount, (x) => Number.isInteger(x)) &&
    typeof c.gaveUp === 'boolean' &&
    isNotes(c.notes) &&
    typeof c.t === 'number'
  )
}

export const keepValid = (l: Challenge[]) => l.filter(isChallenge)
export const readChallenges = () => keepValid(read(CHALLENGES_KEY, isChallengeList) ?? [])

export const put = (l: Challenge[], c: Challenge): Challenge[] => [{ ...c, t: Date.now() }, ...l.filter((x) => x.id !== c.id)].slice(0, LIMIT)

export const newChallenge = (id: string, myNumber: string): Challenge => ({
  id,
  mine: true,
  rival: null,
  myNumber,
  theirNumber: null,
  guesses: [],
  gaveUp: false,
  theirCount: null,
  notes: NO_NOTES,
  t: 0,
})

/** Takes in a received link without losing what was already played. */
export function receive(l: Challenge[], m: Message): Challenge {
  const known = l.find((c) => c.id === m.id)
  const base: Challenge = known ?? { ...newChallenge(m.id, '012'), myNumber: null, mine: m.type === 'return' }
  if (m.type === 'challenge') return known ?? { ...base, rival: m.name, theirNumber: m.number }
  if (m.type === 'return')
    return known && (!known.mine || known.theirNumber) ? known : { ...base, rival: m.name, theirNumber: m.number, theirCount: m.theirs }
  return known?.mine ? known : { ...base, rival: m.name, theirCount: m.theirs }
}

export const isDone = (c: Challenge) => c.gaveUp || (!!c.theirNumber && c.guesses.at(-1)?.bulls === c.theirNumber.length)
/** What gets sent: 0 means I gave up. */
export const myCount = (c: Challenge) => (c.gaveUp ? 0 : c.guesses.length)

export type Step = 'send' | 'play' | 'return' | 'wait' | 'result'
export function stepOf(c: Challenge): Step {
  if (!c.theirNumber) return c.mine ? 'send' : 'result'
  if (!isDone(c)) return 'play'
  if (c.theirCount !== null) return 'result'
  return c.myNumber ? 'wait' : 'return'
}

export const outcome = (c: Challenge) => (c.theirCount === null ? null : compare(myCount(c), c.theirCount))
