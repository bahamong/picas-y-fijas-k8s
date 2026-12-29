import { afterEach, describe, expect, it } from 'vitest'
import { en } from '../src/i18n/en'
import { es } from '../src/i18n/es'
import { formatNumber, scoreInWords, setLanguage, t } from '../src/i18n'

type Leaf = string | ((...a: never[]) => string)
function leaves(x: unknown, path = ''): [string, Leaf][] {
  if (typeof x === 'string' || typeof x === 'function') return [[path, x as Leaf]]
  return Object.entries(x as object).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k))
}

afterEach(() => setLanguage('en'))

describe('languages', () => {
  const [a, b] = [leaves(en), leaves(es)]
  it('both have exactly the same texts', () => {
    expect(b.map(([k]) => k)).toEqual(a.map(([k]) => k))
    for (const [i, [k, v]] of a.entries()) {
      const other = b[i]![1]
      expect(typeof other, k).toBe(typeof v)
      if (typeof v === 'string') expect(other, k).not.toBe('')
    }
  })
  it('nothing was left untranslated', () => {
    // Words that really are the same in both languages.
    const same = ['stats.modes.solo', 'live.rival']
    const equal = a.filter(([k, v], i) => typeof v === 'string' && v === b[i]![1] && !same.includes(k)).map(([k]) => k)
    expect(equal).toEqual([])
  })
  it('scores have singular and plural', () => {
    const say = () => [
      [1, 2],
      [2, 0],
      [0, 1],
      [0, 0],
    ].map(([bulls, cows]) => scoreInWords({ bulls: bulls!, cows: cows! }))
    expect(say()).toEqual(['1 bull and 2 cows', '2 bulls', '1 cow', 'no bulls or cows'])
    setLanguage('es')
    expect(say()).toEqual(['1 fija y 2 picas', '2 fijas', '1 pica', 'ni picas ni fijas'])
  })
  it('numbers are written the way each language does', () => {
    expect([formatNumber(5040), formatNumber(6.25, 1)]).toEqual(['5,040', '6.3'])
    setLanguage('es')
    expect([formatNumber(5040), formatNumber(6.25, 1)]).toEqual(['5.040', '6,3'])
    expect(t.game).toBe('Picas y fijas')
  })
})
