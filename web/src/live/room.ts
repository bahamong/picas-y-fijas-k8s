import { isSize, random, type Size } from '../game/number'

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'

/** The code starts with how many digits are in play, followed by five letters: 4KMTXR. */
export function newRoom(size: Size): string {
  let s = String(size)
  for (let i = 0; i < 5; i++) s += LETTERS[random(LETTERS.length)]
  return s
}

export function readRoom(text: string): { room: string; size: Size } | null {
  const room = text.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const size = Number(room[0])
  return isSize(size) && /^\d[A-Z]{5}$/.test(room) ? { room, size } : null
}
