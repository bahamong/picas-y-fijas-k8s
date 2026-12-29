import { describe, expect, it } from 'vitest'
import { allNumbers, fits, isNumber, possible, randomNumber, review, score, tryNumber, type Guess, type Size } from '../src/game/number'
import { think, type Level } from '../src/game/machine'
import { giveUp, isDuel, newDuel, play, turnOf } from '../src/game/duel'
import { dailyNumber, dateOf, ordinal, shareText, streak } from '../src/game/daily'
import { markDigit, NO_NOTES } from '../src/game/notes'
import { dice } from './helpers'

describe('scoring', () => {
  it.each([
    ['8310', '3815', 1, 2],
    ['8310', '2679', 0, 0],
    ['8310', '8310', 4, 0],
    ['8310', '0138', 0, 4],
    ['4271', '1234', 1, 2],
    ['0123', '0132', 2, 2],
    ['123', '132', 1, 2],
    ['01234', '43210', 1, 4],
  ])('%s against %s: %i bulls and %i cows', (secret, n, bulls, cows) => {
    expect(score(secret, n)).toEqual({ bulls, cows })
  })

  it('matches a naive version in thousands of cases', () => {
    const d = dice(7)
    for (let k = 0; k < 5000; k++) {
      const size = (3 + d(3)) as Size
      const a = randomNumber(size, d)
      const b = randomNumber(size, d)
      const bulls = [...a].filter((c, i) => c === b[i]).length
      const shared = [...a].filter((c) => b.includes(c)).length
      expect(score(a, b)).toEqual({ bulls, cows: shared - bulls })
    }
  })
})

describe('numbers', () => {
  it('checks size, digits and repeats', () => {
    expect(isNumber('0123')).toBe(true)
    for (const bad of ['', '12', '1123', '12a4', '123456', ' 1234', '١٢٣٤', 1234, null]) expect(isNumber(bad)).toBe(false)
    expect(isNumber('123', 4)).toBe(false)
  })
  it('there are 720, 5,040 and 30,240 possible ones', () => {
    expect([allNumbers(3).length, allNumbers(4).length, allNumbers(5).length]).toEqual([720, 5040, 30240])
    expect(new Set(allNumbers(4)).size).toBe(5040)
  })
  it('random numbers are valid and well spread', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const n = randomNumber(4)
      expect(isNumber(n, 4)).toBe(true)
      seen.add(n[0]!)
    }
    expect(seen.size).toBe(10)
  })
  it('clues narrow the options and never rule out the secret', () => {
    const secret = '8310'
    const guesses = ['1234', '5678', '3815'].map((n) => tryNumber(secret, n))
    const left = review(4, guesses)
    expect(left).toEqual([...left].sort((a, b) => b - a))
    expect(possible(4, guesses)).toContain(secret)
    expect(possible(4, guesses).length).toBe(left.at(-1))
    expect(fits(secret, guesses)).toBe(true)
  })
  it('notes go from unmarked to ruled out, certain and back', () => {
    const once = markDigit(NO_NOTES, '3')
    expect([once, markDigit(once, '3'), markDigit(markDigit(once, '3'), '3')]).toEqual(['---x------', '---o------', NO_NOTES])
  })
})

describe('machine', () => {
  const game = (level: Level, size: Size, seed: number) => {
    const d = dice(seed)
    const secret = randomNumber(size, d)
    const clues: Guess[] = []
    while (clues.at(-1)?.bulls !== size && clues.length < 200) clues.push(tryNumber(secret, think(size, clues, level, d)))
    return clues.length
  }
  const average = (level: Level, times: number) => Array.from({ length: times }, (_, i) => game(level, 4, i * 97 + 1)).reduce((a, b) => a + b) / times

  it('each level is stronger than the one before', { timeout: 60_000 }, () => {
    const [easy, medium, hard] = [average('easy', 60), average('medium', 60), average('hard', 60)]
    console.info(`Average guesses: easy ${easy.toFixed(1)}, medium ${medium.toFixed(1)}, hard ${hard.toFixed(1)}`)
    expect(hard).toBeLessThan(6)
    expect(medium).toBeGreaterThan(hard + 0.3)
    expect(easy).toBeGreaterThan(medium + 1)
    expect(easy).toBeLessThan(40)
  })
  it('the hard one always finishes with 3 and 5 digits', () => {
    for (let i = 1; i < 6; i++) {
      expect(game('hard', 3, i)).toBeLessThan(12)
      expect(game('hard', 5, i)).toBeLessThan(12)
    }
  })
})

describe('duel', () => {
  it('alternates turns and ends with four bulls', () => {
    let d = newDuel(4, ['8135', '4271'], 1)
    expect(turnOf(d)).toBe(1)
    expect(play(d, 0, '1234')).toBe(d)
    expect(play(d, 1, '1123')).toBe(d)
    d = play(d, 1, '1234')
    expect(d.guesses[1]).toEqual([{ n: '1234', bulls: 1, cows: 1 }])
    expect(turnOf(d)).toBe(0)
    d = play(d, 0, '4271')
    expect(d.winner).toBe(0)
    expect(turnOf(d)).toBeNull()
    expect(play(d, 1, '8135')).toBe(d)
    expect(isDuel(JSON.parse(JSON.stringify(d)))).toBe(true)
  })
  it('giving up hands the game to the other side', () => {
    expect(giveUp(newDuel(4, ['8135', '4271'], 0), 0).winner).toBe(1)
  })
  it('rejects saved games that are damaged', () => {
    const d = newDuel(4, ['8135', '4271'], 0)
    for (const bad of [null, {}, { ...d, secrets: ['1', '2'] }, { ...d, guesses: [[], [{ n: '1234', bulls: 0, cows: 0 }, { n: '1235', bulls: 0, cows: 0 }]] }, { ...d, starts: 5 }])
      expect(isDuel(bad)).toBe(false)
  })
})

describe('number of the day', () => {
  it('never changes for a date already published', () => {
    expect(['2026-12-28', '2026-12-29', '2027-01-01'].map(dailyNumber)).toMatchInlineSnapshot(`
      [
        "1652",
        "6892",
        "0256",
      ]
    `)
  })
  it('is valid and varied for ten years', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 3650; i++) {
      const n = dailyNumber(new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10))
      expect(isNumber(n, 4)).toBe(true)
      seen.add(n)
    }
    expect(seen.size).toBeGreaterThan(2400)
  })
  it('counts days and streaks', () => {
    expect(ordinal('2026-12-28')).toBe(1)
    expect(ordinal('2027-01-01')).toBe(5)
    expect(dateOf(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
    const s = new Set(['2026-12-29', '2026-12-30', '2026-12-31'])
    expect(streak(s, '2027-01-01')).toBe(3)
    expect(streak(new Set([...s, '2027-01-01']), '2027-01-01')).toBe(4)
    expect(streak(s, '2027-01-02')).toBe(0)
  })
  it('shares without giving the numbers away', () => {
    const t = shareText('Bulls and Cows No. 1: 2 guesses', [tryNumber('8310', '3815'), tryNumber('8310', '8310')], 'https://x')
    expect(t).toBe('Bulls and Cows No. 1: 2 guesses\n🟡⚪⚪\n🟡🟡🟡🟡\nhttps://x')
  })
})
