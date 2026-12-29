import { describe, expect, it } from 'vitest'
import { cleanName, compare, decode, encode, newId, type Message } from '../src/game/link'
import { myCount, newChallenge, outcome, receive, stepOf, type Challenge } from '../src/data/challenges'
import { tryNumber } from '../src/game/number'

const messages: Message[] = [
  { type: 'challenge', id: 'abc234', name: 'Ana', number: '0123' },
  { type: 'challenge', id: 'abc234', name: 'Ñandú | José 🎲', number: '98765' },
  { type: 'return', id: 'abc234', name: 'Beto', number: '427', theirs: 0 },
  { type: 'final', id: 'abc234', name: 'Ana', theirs: 12, yours: 7 },
]

describe('links', () => {
  it.each(messages)('there and back: $type from $name', (m) => {
    const c = encode(m)
    expect(c).toMatch(/^[\w-]+$/)
    expect(decode(c)).toEqual(m)
  })
  it('does not show the number or the name at a glance', () => {
    for (let i = 0; i < 50; i++) {
      const plain = atob(encode(messages[0]!).replace(/-/g, '+').replace(/_/g, '/'))
      expect(plain).not.toContain('0123')
      expect(plain).not.toContain('Ana')
    }
  })
  it('rejects links that are cut short, altered or made up', () => {
    const c = encode(messages[0]!)
    for (let i = 1; i < c.length; i++) expect(decode(c.slice(0, i))).toBeNull()
    for (const bad of ['', '%%%', 'AAAA', 'x'.repeat(500), c + 'AAAA']) expect(decode(bad)).toBeNull()
    let passed = 0
    for (let i = 0; i < c.length; i++) if (decode(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1))) passed++
    expect(passed).toBeLessThanOrEqual(1)
  })
  it('cleans up odd names', () => {
    expect(cleanName('  Ana \n María\u202e ')).toBe('Ana María')
    expect([...cleanName('🎲'.repeat(40))].length).toBe(16)
    expect(newId()).toMatch(/^[a-z0-9]{6}$/)
  })
  it('compares results; giving up loses against anyone', () => {
    expect([compare(5, 6), compare(6, 5), compare(5, 5), compare(0, 30), compare(30, 0), compare(0, 0)]).toEqual([-1, 1, 0, 1, -1, 0])
  })
})

describe('whole challenge between two devices', () => {
  it('there, back and result, even if the same link is opened twice', () => {
    const id = 'abc234'
    let ana: Challenge = newChallenge(id, '8310')
    expect(stepOf(ana)).toBe('send')

    let beto = receive([], { type: 'challenge', id, name: 'Ana', number: '8310' })
    expect(stepOf(beto)).toBe('play')
    beto = { ...beto, guesses: [tryNumber('8310', '3815'), tryNumber('8310', '8310')] }
    expect(receive([beto], { type: 'challenge', id, name: 'Ana', number: '8310' })).toEqual(beto)
    expect(stepOf(beto)).toBe('return')
    beto = { ...beto, myNumber: '4271' }
    expect(stepOf(beto)).toBe('wait')

    const back: Message = { type: 'return', id, name: 'Beto', number: '4271', theirs: myCount(beto) }
    ana = receive([ana], back)
    expect(stepOf(ana)).toBe('play')
    ana = { ...ana, guesses: [tryNumber('4271', '4271')] }
    expect(receive([ana], back)).toEqual(ana)
    expect(stepOf(ana)).toBe('result')
    expect(outcome(ana)).toBe(-1)

    beto = receive([beto], { type: 'final', id, name: 'Ana', theirs: 1, yours: 2 })
    expect(stepOf(beto)).toBe('result')
    expect(outcome(beto)).toBe(1)
  })
  it('whoever opens their own challenge still sees it as theirs', () => {
    const ana = newChallenge('abc234', '8310')
    expect(receive([ana], { type: 'challenge', id: 'abc234', name: 'Ana', number: '8310' })).toEqual(ana)
  })
})
