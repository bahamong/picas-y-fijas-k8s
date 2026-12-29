import { PREFIX } from './storage'

/**
 * The first public version saved its data with Spanish names. This moves it to the current names, once,
 * so nobody loses a game or their stats. Whatever does not make sense is dropped later, when it is read.
 */
const OLD = 'pyf2:'
const KEYS: Record<string, string> = {
  nombre: 'name',
  ayudas: 'hints',
  largo: 'size',
  dia: 'daily',
  maquina: 'machine',
  pareja: 'pair',
  retos: 'challenges',
  marcas: 'stats',
  'solo:3': 'solo:3',
  'solo:4': 'solo:4',
  'solo:5': 'solo:5',
}
const FIELDS: Record<string, string> = {
  largo: 'size',
  secreto: 'secret',
  secretos: 'secrets',
  intentos: 'guesses',
  fijas: 'bulls',
  picas: 'cows',
  notas: 'notes',
  rendido: 'gaveUp',
  fecha: 'date',
  nivel: 'level',
  duelo: 'duel',
  empieza: 'starts',
  ganador: 'winner',
  nombres: 'names',
  mio: 'mine',
  miNumero: 'myNumber',
  suNumero: 'theirNumber',
  suyos: 'theirCount',
  modo: 'mode',
  i: 'count',
  g: 'won',
  f: 'date',
}
const VALUES: Record<string, Record<string, string>> = {
  modo: { dia: 'daily', maquina: 'machine', enlace: 'link', vivo: 'live' },
  nivel: { facil: 'easy', media: 'medium', dificil: 'hard' },
}

function convert(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(convert)
  if (!x || typeof x !== 'object') return x
  return Object.fromEntries(
    Object.entries(x).map(([k, v]) => {
      if (k === 'nombres' && Array.isArray(v)) return ['names', v.map((n) => (/^Jugador [12]$/.test(n) ? '' : n))]
      return [FIELDS[k] ?? k, VALUES[k]?.[v as string] ?? convert(v)]
    }),
  )
}

export function migrate(): void {
  try {
    for (const old of Object.keys(localStorage)) {
      if (!old.startsWith(OLD)) continue
      const text = localStorage.getItem(old)!
      const name = old.slice(OLD.length)
      const key = KEYS[name]
      if (name === 'tema') localStorage.setItem(PREFIX + 'theme', text === 'oscuro' ? 'dark' : 'light')
      else if (key && localStorage.getItem(PREFIX + key) === null) {
        try {
          localStorage.setItem(PREFIX + key, JSON.stringify(convert(JSON.parse(text))))
        } catch (e) {
          // Damaged data has nothing to rescue; if storage is full, leave the original where it is.
          if (!(e instanceof SyntaxError)) continue
        }
      }
      localStorage.removeItem(old)
    }
  } catch {
    // The browser does not allow storage: there is nothing to move.
  }
}
