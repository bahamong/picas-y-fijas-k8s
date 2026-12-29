/** Core rules: which numbers are valid and how a guess is scored. A "fija" is a bull and a "pica" is a cow. */

/** How many digits the secret number has. */
export type Size = 3 | 4 | 5
export const SIZES: readonly Size[] = [3, 4, 5]

export interface Score {
  /** Right digit in the right place. */
  bulls: number
  /** Right digit in the wrong place. */
  cows: number
}

export interface Guess extends Score {
  n: string
}

export function isSize(x: unknown): x is Size {
  return x === 3 || x === 4 || x === 5
}

export function isNumber(n: unknown, size?: number): n is string {
  if (typeof n !== 'string' || !/^\d{3,5}$/.test(n)) return false
  if (size !== undefined && n.length !== size) return false
  return new Set(n).size === n.length
}

export function score(secret: string, n: string): Score {
  let bulls = 0
  let cows = 0
  for (let i = 0; i < n.length; i++) {
    const c = n[i]!
    if (secret[i] === c) bulls++
    else if (secret.includes(c)) cows++
  }
  return { bulls, cows }
}

export function tryNumber(secret: string, n: string): Guess {
  return { n, ...score(secret, n) }
}

/** Uniform integer in [0, max) from the browser's secure generator. */
export function random(max: number): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0]! >= limit)
  return box[0]! % max
}

export function randomNumber(size: Size, pick: (max: number) => number = random): string {
  const bag = [...'0123456789']
  let n = ''
  for (let i = 0; i < size; i++) n += bag.splice(pick(bag.length), 1)[0]
  return n
}

const cache = new Map<Size, string[]>()

/** Every possible number of that size: 720, 5,040 or 30,240. */
export function allNumbers(size: Size): string[] {
  let list = cache.get(size)
  if (!list) {
    list = []
    const build = (n: string) => {
      if (n.length === size) return void list!.push(n)
      for (const d of '0123456789') if (!n.includes(d)) build(n + d)
    }
    build('')
    cache.set(size, list)
  }
  return list
}

export function fits(candidate: string, clues: readonly Guess[]): boolean {
  return clues.every((g) => {
    const s = score(candidate, g.n)
    return s.bulls === g.bulls && s.cows === g.cows
  })
}

export function possible(size: Size, clues: readonly Guess[]): string[] {
  return allNumbers(size).filter((c) => fits(c, clues))
}

/** How many numbers were still possible after each guess. */
export function review(size: Size, guesses: readonly Guess[]): number[] {
  let left = allNumbers(size)
  return guesses.map((g) => {
    left = left.filter((c) => fits(c, [g]))
    return left.length
  })
}
