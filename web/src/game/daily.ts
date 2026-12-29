import { randomNumber, type Guess } from './number'

/** Date of the first daily number. */
const START = Date.UTC(2026, 11, 28)

/** The player's own calendar date, not the UTC one. */
export function dateOf(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

export function isDate(f: unknown): f is string {
  return typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f))
}

export function ordinal(date: string): number {
  return Math.round((Date.parse(date + 'T00:00:00Z') - START) / 86_400_000) + 1
}

/** Seeded generator: the same date gives the same number on every device. */
function seeded(text: string): (max: number) => number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (max) => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % max
  }
}

/** Never change the seed text: every past and future number depends on it. */
export function dailyNumber(date: string): string {
  return randomNumber(4, seeded('picas y fijas ' + date))
}

/** Days solved in a row up to today; if today has not been played yet, up to yesterday. */
export function streak(solved: ReadonlySet<string>, today: string): number {
  let day = Date.parse(today + 'T00:00:00Z')
  const key = () => new Date(day).toISOString().slice(0, 10)
  if (!solved.has(key())) day -= 86_400_000
  let n = 0
  while (solved.has(key())) {
    n++
    day -= 86_400_000
  }
  return n
}

export function shareText(title: string, guesses: readonly Guess[], url: string): string {
  const rows = guesses.map((g) => (g.bulls + g.cows ? '🟡'.repeat(g.bulls) + '⚪'.repeat(g.cows) : '✖️'))
  return [title, ...rows, url].join('\n')
}
