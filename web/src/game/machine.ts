import { allNumbers, possible, random, randomNumber, score, type Guess, type Size } from './number'

export type Level = 'easy' | 'medium' | 'hard'
export const LEVELS: readonly Level[] = ['easy', 'medium', 'hard']

type Pick = (max: number) => number

const SAMPLE = 220

/**
 * Chooses the machine's next guess.
 * - easy: forgets most of its clues;
 * - medium: sometimes overlooks a clue;
 * - hard: uses all of them and looks for the number that rules out the most.
 */
export function think(size: Size, clues: readonly Guess[], level: Level, pick: Pick = random): string {
  if (clues.length === 0) return randomNumber(size, pick)
  const used = new Set(clues.map((g) => g.n))

  if (level !== 'hard') {
    const memory = level === 'easy' ? 45 : 80
    const remembered = clues.filter(() => pick(100) < memory)
    const options = possible(size, remembered).filter((c) => !used.has(c))
    return options[pick(options.length)] ?? randomNumber(size, pick)
  }

  const candidates = possible(size, clues)
  if (candidates.length <= 2) return candidates[0] ?? allNumbers(size)[0]!
  return mostInformative(candidates, pick)
}

/** The candidate whose answers split the others best (smallest expected size of the remaining group). */
function mostInformative(candidates: string[], pick: Pick): string {
  const trials = sample(candidates, SAMPLE, pick)
  const against = sample(candidates, 1500, pick)
  const groups = new Uint16Array(36)
  let best = trials[0]!
  let lowest = Infinity
  for (const t of trials) {
    groups.fill(0)
    for (const c of against) {
      const s = score(c, t)
      groups[s.bulls * 6 + s.cows]!++
    }
    let cost = 0
    for (const g of groups) cost += g * g
    if (cost < lowest) {
      lowest = cost
      best = t
    }
  }
  return best
}

function sample<T>(list: T[], count: number, pick: Pick): T[] {
  if (list.length <= count) return list
  const copy = list.slice()
  for (let i = 0; i < count; i++) {
    const j = i + pick(copy.length - i)
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy.slice(0, count)
}
