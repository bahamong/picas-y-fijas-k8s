import { isNumber, random } from './number'

/**
 * Challenges that travel entirely inside a link, with no server.
 * The content is disguised so it cannot be read at a glance. This is not encryption: someone with
 * technical knowledge can work it out, and the app says so.
 */
export type Message =
  /** "Guess my number". */
  | { type: 'challenge'; id: string; name: string; number: string }
  /** "I got yours in n guesses; now guess mine". n = 0 means they gave up. */
  | { type: 'return'; id: string; name: string; number: string; theirs: number }
  /** "This is how it ended". theirs: the sender's guesses; yours: the receiver's. */
  | { type: 'final'; id: string; name: string; theirs: number; yours: number }

const TYPES = ['challenge', 'return', 'final'] as const
const VERSION = 1
export const NAME_MAX = 16

export function cleanName(x: string): string {
  return [...x.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()]
    .slice(0, NAME_MAX)
    .join('')
    .trim()
}

export function newId(): string {
  let id = ''
  for (let i = 0; i < 6; i++) id += '23456789abcdefghjkmnpqrstuvwxyz'[random(31)]
  return id
}

function disguise(bytes: Uint8Array, salt: number): Uint8Array {
  let h = Math.imul(salt + 1, 0x9e3779b1)
  return bytes.map((b) => {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) + 0x6d2b79f5
    return b ^ ((h >>> 16) & 255)
  })
}

function checksum(bytes: Uint8Array): number {
  let h = 0x811c9dc5
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193)
  return (h ^ (h >>> 16)) & 0xffff
}

export function encode(m: Message): string {
  const fields =
    m.type === 'challenge'
      ? [m.id, m.number, m.name]
      : m.type === 'return'
        ? [m.id, m.number, m.theirs, m.name]
        : [m.id, m.theirs, m.yours, m.name]
  const body = new TextEncoder().encode(TYPES.indexOf(m.type) + fields.join('|'))
  const check = checksum(body)
  const salt = random(256)
  const data = disguise(Uint8Array.of(check >> 8, check & 255, ...body), salt)
  const text = String.fromCharCode(VERSION, salt, ...data)
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Returns null if the link is cut short, altered or from another version. */
export function decode(text: string): Message | null {
  try {
    if (text.length > 200) return null
    const raw = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    if (raw[0] !== VERSION) return null
    const data = disguise(raw.subarray(2), raw[1]!)
    const body = data.subarray(2)
    if (checksum(body) !== (data[0]! << 8) + data[1]!) return null
    const plain = new TextDecoder('utf-8', { fatal: true }).decode(body)
    const type = TYPES[Number(plain[0])]
    const [id = '', a = '', b = '', ...rest] = plain.slice(1).split('|')
    if (!/^[a-z0-9]{6}$/.test(id)) return null
    const count = (x: string) => (/^\d{1,3}$/.test(x) ? Number(x) : NaN)
    if (type === 'challenge') {
      const name = cleanName([b, ...rest].join('|'))
      return isNumber(a) && name ? { type, id, number: a, name } : null
    }
    const name = cleanName(rest.join('|'))
    if (!name || Number.isNaN(count(b))) return null
    if (type === 'return') return isNumber(a) ? { type, id, number: a, theirs: count(b), name } : null
    if (type === 'final') return Number.isNaN(count(a)) ? null : { type, id, theirs: count(a), yours: count(b), name }
    return null
  } catch {
    return null
  }
}

/** Compares two counts: -1 if a wins, 1 if b wins, 0 for a tie. Zero guesses means giving up. */
export function compare(a: number, b: number): -1 | 0 | 1 {
  const x = a || Infinity
  const y = b || Infinity
  return x === y ? 0 : x < y ? -1 : 1
}
