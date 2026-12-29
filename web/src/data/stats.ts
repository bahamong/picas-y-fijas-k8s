import { isDate } from '../game/daily'
import { isSize, type Size } from '../game/number'
import { read, write } from './storage'

export type Mode = 'solo' | 'daily' | 'machine' | 'link' | 'live'
export const MODES: readonly Mode[] = ['solo', 'daily', 'machine', 'link', 'live']

export interface Stat {
  mode: Mode
  size: Size
  /** Guesses used. */
  count: number
  /** Whether they got the number or won the duel. */
  won: boolean
  /** Calendar day it was played on. */
  date: string
}

const LIMIT = 1000

const isList = (x: unknown): x is Stat[] => Array.isArray(x)
const isStat = (s: Stat) =>
  s && MODES.includes(s.mode) && isSize(s.size) && Number.isInteger(s.count) && s.count >= 0 && typeof s.won === 'boolean' && isDate(s.date)

export function readStats(): Stat[] {
  return (read('stats', isList) ?? []).filter(isStat)
}

export function addStat(s: Stat): void {
  const list = readStats()
  // The daily number counts only once per date.
  if (s.mode === 'daily' && list.some((x) => x.mode === 'daily' && x.date === s.date)) return
  write('stats', [...list, s].slice(-LIMIT))
}

export interface Summary {
  played: number
  won: number
  best: number | null
  average: number | null
  /** How many times it took 1, 2, 3… guesses; the last slot gathers the rest. */
  spread: number[]
}

export const SLOTS = 10

export function summarize(stats: readonly Stat[]): Summary {
  const won = stats.filter((s) => s.won && s.count > 0)
  const spread = Array<number>(SLOTS).fill(0)
  for (const s of won) spread[Math.min(s.count, SLOTS) - 1]!++
  return {
    played: stats.length,
    won: won.length,
    best: won.length ? Math.min(...won.map((s) => s.count)) : null,
    average: won.length ? won.reduce((sum, s) => sum + s.count, 0) / won.length : null,
    spread,
  }
}
