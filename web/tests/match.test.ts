import { describe, expect, it } from 'vitest'
import { isSaved, Match, type Card, type Envelope } from '../src/live/match'
import { newRoom, readRoom } from '../src/live/room'

/** Two devices joined by a cable that can be cut. Messages go through JSON, as they do on the network. */
async function table(numbers = ['8310', '4271']) {
  const queue: [number, string][] = []
  const p: Match[] = []
  let cable = false
  const sendFrom = (from: number) => (e: Envelope) => void (cable && queue.push([1 - from, JSON.stringify(e)]))
  for (const i of [0, 1]) p.push(await Match.create({ name: ['Ana', 'Beto'][i]!, number: numbers[i]!, size: 4 }, sendFrom(i), () => {}))
  const run = async () => {
    let n = 0
    while (queue.length) {
      if (++n > 200) throw new Error('The messages never stop going back and forth')
      const [a, t] = queue.shift()!
      p[a]!.receive(JSON.parse(t), 'e' + (1 - a))
    }
    await new Promise((r) => setTimeout(r, 15))
    if (queue.length) await run()
  }
  const connect = async () => {
    cable = true
    p[0]!.peerJoined('e1')
    p[1]!.peerJoined('e0')
    await run()
  }
  const cut = () => {
    cable = false
    queue.length = 0
    p[0]!.peerLeft('e1')
    p[1]!.peerLeft('e0')
  }
  const reload = (i: number) => {
    const g = JSON.parse(JSON.stringify(p[i]!.saved()))
    expect(isSaved(g)).toBe(true)
    p[i] = Match.resume(g, sendFrom(i), () => {})
  }
  const whose = () => (p[0]!.state().myTurn ? 0 : 1)
  return { p, run, connect, cut, reload, whose, numbers }
}

describe('live game', () => {
  it('is played to the end and then checked', async () => {
    const m = await table()
    expect(m.p[0]!.state().phase).toBe('waiting')
    await m.connect()
    expect(m.p.map((x) => x.state().phase)).toEqual(['playing', 'playing'])
    expect(m.p[0]!.state().myTurn).not.toBe(m.p[1]!.state().myTurn)
    const a = m.whose()
    m.p[a]!.play('5698')
    await m.run()
    expect(m.p[a]!.state().mine[0]!.bulls).toBeDefined()
    expect(m.whose()).toBe(1 - a)
    m.p[1 - a]!.play(m.numbers[a]!)
    await m.run()
    const [winner, loser] = [m.p[1 - a]!.state(), m.p[a]!.state()]
    expect([winner.won, loser.won]).toEqual([true, false])
    expect(winner.rivalNumber).toBe(m.numbers[a])
    expect(loser.rivalNumber).toBe(m.numbers[1 - a])
    expect([winner.honest, loser.honest]).toEqual([true, true])
  })

  it('does not leak the number before the end', async () => {
    const seen: string[] = []
    const match = await Match.create({ name: 'Ana', number: '8310', size: 4 }, (s) => seen.push(JSON.stringify(s)), () => {})
    match.peerJoined('x')
    expect(seen).toHaveLength(1)
    expect(JSON.parse(seen[0]!)).not.toHaveProperty('number')
    expect(JSON.parse(seen[0]!)).not.toHaveProperty('salt')
  })

  it('carries on after a cut and a reload in the middle of a turn', async () => {
    const m = await table()
    await m.connect()
    const a = m.whose()
    m.p[a]!.play('5698')
    m.cut()
    expect(m.p[a]!.state().mine).toEqual([{ n: '5698' }])
    m.reload(a)
    m.reload(1 - a)
    await m.connect()
    expect(m.p[a]!.state().mine[0]!.bulls).toBeDefined()
    expect(m.p[1 - a]!.state().theirs).toHaveLength(1)
    expect(m.whose()).toBe(1 - a)
  })

  it('ignores moves out of turn, changes to what was played and a third person', async () => {
    const m = await table()
    await m.connect()
    const a = m.whose()
    const b = 1 - a
    const card = m.p[b]!.saved().mine as Card
    m.p[a]!.receive({ ...card, guesses: ['1234', '5678'] }, 'e' + b)
    expect(m.p[a]!.state().theirs).toHaveLength(0)
    m.p[a]!.receive({ ...card, me: 'other', guesses: [] }, 'e9')
    expect(m.p[a]!.state().rival).toBe(['Ana', 'Beto'][b])
    for (const junk of [null, 3, 'x', {}, { v: 1 }, { ...card, guesses: 'abc' }, { ...card, answers: [[9, 9]] }]) m.p[a]!.receive(junk, 'e' + b)
    expect(m.p[a]!.state().phase).toBe('playing')
  })

  it('catches whoever answers wrong or changes their number', async () => {
    const m = await table()
    await m.connect()
    const a = m.whose()
    const b = 1 - a
    m.p[a]!.play('5698')
    const { mine, salt } = m.p[b]!.saved()
    m.p[a]!.receive({ ...mine, answers: [[0, 0]], gaveUp: true, number: m.numbers[b], salt }, 'e' + b)
    await new Promise((r) => setTimeout(r, 20))
    const honest = m.numbers[b]!.split('').every((c) => !'5698'.includes(c))
    expect(m.p[a]!.state().honest).toBe(honest)
    const n = await table()
    await n.connect()
    const other = n.p[1]!.saved()
    n.p[0]!.receive({ ...other.mine, gaveUp: true, number: '5678', salt: other.salt }, 'e1')
    await new Promise((r) => setTimeout(r, 20))
    expect(n.p[0]!.state().honest).toBe(false)
  })

  it('allows a rematch, even if the connection dropped right on winning', async () => {
    const m = await table()
    await m.connect()
    const a = m.whose()
    m.p[a]!.play(m.numbers[1 - a]!)
    await m.run()
    expect(m.p[a]!.state().won).toBe(true)
    await m.p[a]!.rematch('0123')
    await m.run()
    expect(m.p[1 - a]!.state().rivalWantsRematch).toBe(true)
    expect(m.p[1 - a]!.state().phase).toBe('over')
    await m.p[1 - a]!.rematch('9876')
    await m.run()
    expect(m.p.map((x) => x.state().phase)).toEqual(['playing', 'playing'])
    expect(m.p[0]!.state().theirs).toHaveLength(0)

    const n = await table()
    await n.connect()
    const b = n.whose()
    n.p[b]!.giveUp()
    // The rival does not get to know; whoever gave up has already chosen a new number.
    n.cut()
    await n.p[b]!.rematch('0123')
    await n.connect()
    expect(n.p[1 - b]!.state().won).toBe(true)
    expect(n.p[1 - b]!.state().rivalWantsRematch).toBe(true)
    await n.p[1 - b]!.rematch('4567')
    await n.run()
    expect(n.p.map((x) => x.state().phase)).toEqual(['playing', 'playing'])
  })
})

describe('room codes', () => {
  it('can be read even if typed with spaces or in lower case', () => {
    const s = newRoom(5)
    expect(readRoom(` ${s.toLowerCase().slice(0, 3)} ${s.slice(3)}`)).toEqual({ room: s, size: 5 })
    for (const bad of ['', '4ABC', '9ABCDE', 'ABCDEF', '4ABCDEF']) expect(readRoom(bad)).toBeNull()
  })
})
