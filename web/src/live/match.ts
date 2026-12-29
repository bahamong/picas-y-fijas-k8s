import { fits, isNumber, random, score, type Guess, type Size } from '../game/number'
import type { LiveGuess, LiveState } from './types'

/** Version of the messages. Two devices with different versions are asked to reload. */
const V = 2

/**
 * Live game between two devices, with no referee.
 *
 * Each device publishes its whole card every time something changes or it reconnects, so losing a message
 * or reloading the page does not harm the game. At the start each one hands over a seal (the SHA-256
 * fingerprint of its number); at the end it shows the number, and the other checks the seal and the answers.
 */
export interface Card {
  v: typeof V
  me: string
  /** Who it recognises as its rival; null if there is none yet. */
  to: string | null
  name: string
  size: Size
  round: number
  seal: string
  seed: number
  guesses: string[]
  /** [bulls, cows] for each of the rival's guesses. */
  answers: [number, number][]
  gaveUp: boolean
  number?: string
  salt?: string
  /** How my previous round ended, in case the rival lost the connection right then. */
  previous?: Card
}

export type Envelope = Card | { v: typeof V; full: true }

/** What is saved to be able to come back after a reload. */
export interface Saved {
  mine: Card
  number: string
  salt: string
  rival: Card | null
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export async function sealOf(number: string, salt: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + number))))
}

function isCard(x: unknown): x is Card {
  const c = x as Card
  return (
    !!c &&
    c.v === V &&
    typeof c.me === 'string' &&
    (c.to === null || typeof c.to === 'string') &&
    typeof c.name === 'string' &&
    c.name.length <= 40 &&
    Number.isInteger(c.round) &&
    typeof c.seal === 'string' &&
    Number.isInteger(c.seed) &&
    Array.isArray(c.guesses) &&
    c.guesses.length < 500 &&
    c.guesses.every((n) => isNumber(n, c.size)) &&
    Array.isArray(c.answers) &&
    c.answers.every((a) => Array.isArray(a) && a.length === 2 && a.every((n) => Number.isInteger(n) && n >= 0 && n <= c.size))
  )
}

export const isSaved = (x: unknown): x is Saved => {
  const s = x as Saved
  return !!s && isCard(s.mine) && isNumber(s.number, s.mine.size) && typeof s.salt === 'string' && (s.rival === null || isCard(s.rival))
}

const startsWith = <T>(list: readonly T[], start: readonly T[]) =>
  list.length >= start.length && start.every((x, i) => String(list[i]) === String(x))

export class Match {
  private rival: Card | null
  private next: Card | null = null
  private honest: boolean | null = null
  /** A rematch only accepts the same person. */
  private previousId: string | null = null
  private previousName: string | null = null
  private last = new Map<string, string>()
  peers = new Set<string>()
  problem: LiveState['problem'] = null

  private constructor(
    private mine: Card,
    private number: string,
    private salt: string,
    rival: Card | null,
    private send: (e: Envelope, to: string) => void,
    private notify: () => void,
  ) {
    this.rival = rival
    if (rival) void this.verify()
  }

  static async create(
    player: { name: string; number: string; size: Size },
    send: (e: Envelope, to: string) => void,
    notify: () => void,
  ): Promise<Match> {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
    const mine: Card = {
      v: V,
      me: hex(crypto.getRandomValues(new Uint8Array(8))),
      to: null,
      name: player.name,
      size: player.size,
      round: 1,
      seal: await sealOf(player.number, salt),
      seed: random(2 ** 30),
      guesses: [],
      answers: [],
      gaveUp: false,
    }
    return new Match(mine, player.number, salt, null, send, notify)
  }

  static resume(s: Saved, send: (e: Envelope, to: string) => void, notify: () => void): Match {
    return new Match(s.mine, s.number, s.salt, s.rival, send, notify)
  }

  saved(): Saved {
    return { mine: this.mine, number: this.number, salt: this.salt, rival: this.rival }
  }

  peerJoined(peer: string) {
    this.peers.add(peer)
    this.last.delete(peer)
    this.publish()
    this.notify()
  }

  peerLeft(peer: string) {
    this.peers.delete(peer)
    this.last.delete(peer)
    this.notify()
  }

  receive(x: unknown, from: string) {
    const version = (x as Card)?.v
    if (typeof version === 'number' && version !== V) {
      this.problem = 'version'
      return this.notify()
    }
    if ((x as { full?: true })?.full) {
      if (!this.rival) this.problem = 'full'
      return this.notify()
    }
    if (!isCard(x) || x.size !== this.mine.size) return this.notify()
    if (x.me === this.mine.me) return
    const expected = this.rival?.me ?? this.previousId
    if (expected && expected !== x.me) {
      this.peers.delete(from)
      this.send({ v: V, full: true }, from)
      return this.notify()
    }
    if (x.to !== null && x.to !== this.mine.me) {
      this.peers.delete(from)
      this.problem = 'full'
      return this.notify()
    }
    if (x.round < this.mine.round) return this.publish()
    if (x.round > this.mine.round) {
      if (this.winner() === null && isCard(x.previous) && x.previous.round === this.mine.round) this.merge(x.previous)
      if (this.winner() !== null) {
        this.next = x
        this.publish()
      }
      return this.notify()
    }
    this.merge(x)
    this.publish()
    this.notify()
  }

  /** Takes in only what respects the turn and does not change what was already played. */
  private merge(x: Card) {
    if (!this.rival) this.rival = { ...x, guesses: [], answers: [], gaveUp: false }
    const r = this.rival
    if (x.seal !== r.seal || x.seed !== r.seed) return
    const over = this.winner() !== null

    if (!over && startsWith(x.answers, r.answers)) r.answers = x.answers.slice(0, this.mine.guesses.length)

    const allowed = this.mine.guesses.length + (this.iStart() ? 0 : 1)
    if (this.winner() === null && startsWith(x.guesses, r.guesses) && x.guesses.length <= allowed) {
      for (const n of x.guesses.slice(r.guesses.length)) {
        const s = score(this.number, n)
        r.guesses = [...r.guesses, n]
        this.mine = { ...this.mine, answers: [...this.mine.answers, [s.bulls, s.cows]] }
      }
    }
    if (this.winner() === null) r.gaveUp = x.gaveUp === true
    if (typeof x.number === 'string' && typeof x.salt === 'string' && !r.number) {
      r.number = x.number
      r.salt = x.salt
    }
    void this.verify()
  }

  private async verify() {
    const r = this.rival
    if (!r?.number || !r.salt || this.honest !== null) return
    const sealed = isNumber(r.number, r.size) && (await sealOf(r.number, r.salt)) === r.seal
    if (this.rival !== r) return
    this.honest = sealed && fits(r.number, this.myScoredGuesses())
    this.notify()
  }

  private myScoredGuesses(): Guess[] {
    return this.mine.guesses.flatMap((n, i) => {
      const a = this.rival?.answers[i]
      return a ? [{ n, bulls: a[0], cows: a[1] }] : []
    })
  }

  private iStart(): boolean {
    const r = this.rival!
    const lower = this.mine.me < r.me
    return ((this.mine.seed ^ r.seed) & 1) === 0 ? lower : !lower
  }

  private winner(): 'me' | 'rival' | null {
    const r = this.rival
    if (!r) return null
    const wins = (l: [number, number][]) => l.some(([bulls]) => bulls === this.mine.size)
    if (wins(r.answers) || r.gaveUp) return 'me'
    if (wins(this.mine.answers) || this.mine.gaveUp) return 'rival'
    return null
  }

  private myTurn(): boolean {
    if (!this.rival || this.winner() !== null) return false
    const mine = this.mine.guesses.length
    const theirs = this.rival.guesses.length
    return this.iStart() ? mine === theirs : mine < theirs
  }

  play(n: string) {
    if (!this.myTurn() || !isNumber(n, this.mine.size)) return
    this.mine = { ...this.mine, guesses: [...this.mine.guesses, n] }
    this.publish()
    this.notify()
  }

  giveUp() {
    if (!this.rival || this.winner() !== null) return
    this.mine = { ...this.mine, gaveUp: true }
    this.publish()
    this.notify()
  }

  async rematch(number: string) {
    if (this.winner() === null || !isNumber(number, this.mine.size)) return
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
    const seal = await sealOf(number, salt)
    const { previous: _, ...ending } = this.mine
    this.mine = {
      ...this.mine,
      previous: { ...ending, number: this.number, salt: this.salt },
      round: this.mine.round + 1,
      seal,
      seed: random(2 ** 30),
      guesses: [],
      answers: [],
      gaveUp: false,
    }
    this.number = number
    this.salt = salt
    this.honest = null
    const former = this.rival!
    this.rival = null
    this.previousName = former.name
    this.previousId = former.me
    if (this.next) {
      const n = this.next
      this.next = null
      this.merge(n)
    }
    this.publish()
    this.notify()
  }

  /** Sends the card to each connected device, only if it changed since last time. */
  private publish() {
    const over = this.winner() !== null
    const to = this.rival?.me ?? this.previousId
    const card: Card = { ...this.mine, to, ...(over ? { number: this.number, salt: this.salt } : {}) }
    const text = JSON.stringify(card)
    for (const p of this.peers) {
      if (this.last.get(p) === text) continue
      this.last.set(p, text)
      this.send(card, p)
    }
  }

  state(): LiveState {
    const r = this.rival
    const w = this.winner()
    const mine: LiveGuess[] = this.mine.guesses.map((n, i) => {
      const a = r?.answers[i]
      return a ? { n, bulls: a[0], cows: a[1] } : { n }
    })
    const theirs: LiveGuess[] = (r?.guesses ?? []).map((n, i) => {
      const [bulls, cows] = this.mine.answers[i]!
      return { n, bulls, cows }
    })
    return {
      phase: !r ? 'waiting' : w === null ? 'playing' : 'over',
      connected: this.peers.size > 0,
      rival: r?.name ?? this.previousName,
      size: this.mine.size,
      myNumber: this.number,
      mine,
      theirs,
      myTurn: this.myTurn(),
      won: w === null ? null : w === 'me',
      byGivingUp: w !== null && (this.mine.gaveUp || !!r?.gaveUp),
      rivalNumber: w === null ? null : (r?.number ?? null),
      honest: this.honest,
      rivalWantsRematch: this.next !== null,
      problem: this.problem,
    }
  }
}
