/** The player's notes, one letter per digit: '-' unmarked, 'x' ruled out, 'o' certain. */
export type Notes = string
export const NO_NOTES: Notes = '----------'
export const isNotes = (x: unknown): x is Notes => typeof x === 'string' && /^[-xo]{10}$/.test(x)

export function markDigit(notes: Notes, d: string): Notes {
  const i = Number(d)
  const next = { '-': 'x', x: 'o', o: '-' }[notes[i]!] ?? '-'
  return notes.slice(0, i) + next + notes.slice(i + 1)
}
