import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeStorage } from './helpers'

beforeEach(() => vi.resetModules())
const isNum = (x: unknown): x is number => typeof x === 'number'

describe('storage', () => {
  it('drops damaged data and carries on', async () => {
    const data = fakeStorage({ 'pyf3:x': '{broken' })
    vi.stubGlobal('localStorage', data)
    const s = await import('../src/data/storage')
    expect(s.read('x', isNum)).toBeNull()
    expect(data).not.toHaveProperty('pyf3:x')
    s.write('x', 5)
    expect(s.read('x', isNum)).toBe(5)
  })
  it('uses memory when saving is not allowed, and says so', async () => {
    const no = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: no })
    const s = await import('../src/data/storage')
    s.write('x', 7)
    expect(s.read('x', isNum)).toBe(7)
    expect(s.canStore).toBe(false)
  })
  it('deleting the data keeps the theme and the language', async () => {
    const data = fakeStorage({ 'pyf3:theme': 'dark', 'pyf3:language': 'es', 'pyf3:stats': '[]', other: '1' })
    vi.stubGlobal('localStorage', data)
    const s = await import('../src/data/storage')
    s.forgetAll()
    expect({ ...data }).toEqual({ 'pyf3:theme': 'dark', 'pyf3:language': 'es', other: '1' })
  })
  it('counts the number of the day only once and sums up the stats', async () => {
    vi.stubGlobal('localStorage', fakeStorage())
    const { addStat, readStats, summarize } = await import('../src/data/stats')
    const s = { mode: 'daily', size: 4, count: 6, won: true, date: '2026-12-28' } as const
    addStat(s)
    addStat(s)
    expect(readStats()).toHaveLength(1)
    const r = summarize([s, { ...s, count: 4 }, { ...s, count: 25 }, { ...s, count: 3, won: false }])
    expect(r).toMatchObject({ played: 4, won: 3, best: 4 })
    expect(r.average).toBeCloseTo(35 / 3)
    expect(r.spread[9]).toBe(1)
  })
})

describe('data from the first version, saved with Spanish names', () => {
  const intentos = [{ n: '1234', fijas: 0, picas: 2 }]
  const notas = '-x--o-----'
  const old = {
    'pyf2:tema': 'oscuro',
    'pyf2:nombre': '"Ana"',
    'pyf2:ayudas': 'true',
    'pyf2:largo': '5',
    'pyf2:solo:4': JSON.stringify({ largo: 4, secreto: '8310', intentos, notas, rendido: false }),
    'pyf2:dia': JSON.stringify({ fecha: '2026-12-28', intentos, notas, rendido: true }),
    'pyf2:maquina': JSON.stringify({ nivel: 'dificil', largo: 4, notas, duelo: { largo: 4, secretos: ['8135', '4271'], intentos: [intentos, []], empieza: 0, ganador: null } }),
    'pyf2:pareja': JSON.stringify({ nombres: ['Jugador 1', 'Beto'], largo: 3, duelo: null }),
    'pyf2:retos': JSON.stringify([{ id: 'abc234', mio: true, rival: 'Beto', miNumero: '8310', suNumero: '4271', intentos, rendido: false, suyos: 3, notas, t: 9 }]),
    'pyf2:marcas': JSON.stringify([
      { modo: 'dia', largo: 4, i: 6, g: true, f: '2026-12-28' },
      { modo: 'maquina', largo: 3, i: 4, g: false, f: '2026-12-29' },
    ]),
    'pyf2:vivo:4KMTXR': '{}',
  }
  const open = async (initial: Record<string, string>) => {
    const data = fakeStorage(initial)
    vi.stubGlobal('localStorage', data)
    const { migrate } = await import('../src/data/migrate')
    migrate()
    return data
  }

  it('every game, stat and preference is kept', async () => {
    const data = await open(old)
    expect(Object.keys(data).filter((k) => k.startsWith('pyf2:'))).toEqual([])
    expect(data['pyf3:theme']).toBe('dark')
    const { read, isText } = await import('../src/data/storage')
    const { isSize } = await import('../src/game/number')
    const { isSoloGame } = await import('../src/screens/solo')
    const { isDailyGame } = await import('../src/screens/daily')
    const { isMachineGame } = await import('../src/screens/machine')
    const { isPairGame } = await import('../src/screens/pair')
    const { readStats } = await import('../src/data/stats')
    const { readChallenges } = await import('../src/data/challenges')
    const guesses = [{ n: '1234', bulls: 0, cows: 2 }]
    expect(read('name', isText)).toBe('Ana')
    expect(read('hints', (x): x is boolean => typeof x === 'boolean')).toBe(true)
    expect(read('size', isSize)).toBe(5)
    expect(read('solo:4', isSoloGame)).toEqual({ size: 4, secret: '8310', guesses, notes: notas, gaveUp: false })
    expect(read('daily', isDailyGame)).toEqual({ date: '2026-12-28', guesses, notes: notas, gaveUp: true })
    expect(read('machine', isMachineGame)).toMatchObject({ level: 'hard', duel: { secrets: ['8135', '4271'], guesses: [guesses, []], starts: 0, winner: null } })
    expect(read('pair', isPairGame)).toEqual({ names: ['', 'Beto'], size: 3, duel: null })
    expect(readChallenges()).toEqual([
      { id: 'abc234', mine: true, rival: 'Beto', myNumber: '8310', theirNumber: '4271', guesses, gaveUp: false, theirCount: 3, notes: notas, t: 9 },
    ])
    expect(readStats()).toEqual([
      { mode: 'daily', size: 4, count: 6, won: true, date: '2026-12-28' },
      { mode: 'machine', size: 3, count: 4, won: false, date: '2026-12-29' },
    ])
  })
  it('does not overwrite newer data nor stumble on damaged data', async () => {
    const data = await open({ 'pyf2:nombre': '"Old"', 'pyf3:name': '"New"', 'pyf2:marcas': '{broken' })
    expect({ ...data }).toEqual({ 'pyf3:name': '"New"' })
  })
})
