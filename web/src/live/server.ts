import { isNumber, type Guess } from '../game/number'
import { read, write } from '../data/storage'
import { language, t } from '../i18n'
import type { LiveState, Session } from './types'

/**
 * Client for the Python API. Only used when that server delivers the page.
 * The API keeps its original Spanish routes and field names (see the README for a glossary).
 */
export interface RemoteGame {
  id: number
  creador: string
  estado: 'por_iniciar' | 'en_juego' | 'terminado'
  jugadores: string[]
  turno: string | null
  ganador: string | null
  intentos: { jugador: string; numero: string; picas: number; fijas: number }[]
  numeros_secretos?: Record<string, string>
}

/** What this device needs to keep playing a game it joined. */
export interface Pass {
  id: number
  name: string
  number: string
  token: string
}

export class ServerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(path, {
      method,
      headers: { 'Accept-Language': language, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : null,
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new ServerError(t.server.noAnswer, 0)
  }
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new ServerError(typeof data?.detail === 'string' ? data.detail : t.server.failed, r.status)
  return data as T
}

const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

export const passFor = (id: number) =>
  read(`server:${id}`, (x): x is Pass => {
    const p = x as Pass
    return !!p && p.id === id && isNumber(p.number, 4) && typeof p.name === 'string' && typeof p.token === 'string'
  })

export async function openGames(): Promise<{ id: number; creador: string }[]> {
  return (await call<{ juegos: { id: number; creador: string }[] }>('GET', 'juego?estado=por_iniciar')).juegos
}

export async function podName(): Promise<string> {
  return (await call<{ pod: string }>('GET', 'salud')).pod
}

async function enter(method: 'POST' | 'PUT', path: string, name: string, number: string): Promise<Pass> {
  await call('POST', 'login', { nombre: name })
  const token = newToken()
  const { juego } = await call<{ juego: RemoteGame }>(method, path, { nombre: name, numero: number, ficha: token })
  const pass = { id: juego.id, name, number, token }
  write(`server:${juego.id}`, pass)
  return pass
}

export const createGame = (name: string, number: string) => enter('POST', 'juego', name, number)
export const joinGame = (id: number, name: string, number: string) => enter('PUT', `juego/${id}`, name, number)

export function openServer(pass: Pass): Session {
  const listeners = new Set<() => void>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let closed = false
  let game: RemoteGame | null = null
  let connected = true
  let problem: LiveState['problem'] = null
  let pending: string | null = null
  let state = build()

  function build(): LiveState {
    const guessesOf = (mine: boolean): Guess[] =>
      (game?.intentos ?? []).filter((g) => (g.jugador === pass.name) === mine).map((g) => ({ n: g.numero, bulls: g.fijas, cows: g.picas }))
    const rival = game?.jugadores.find((j) => j !== pass.name) ?? null
    const over = game?.estado === 'terminado'
    const mine = guessesOf(true)
    return {
      phase: over ? 'over' : game?.estado === 'en_juego' ? 'playing' : 'waiting',
      connected,
      rival,
      size: 4,
      myNumber: pass.number,
      mine: pending ? [...mine, { n: pending }] : mine,
      theirs: guessesOf(false),
      myTurn: !pending && game?.turno === pass.name,
      won: over ? game!.ganador === pass.name : null,
      byGivingUp: over && !game!.intentos.some((g) => g.fijas === 4),
      rivalNumber: (over && rival && game!.numeros_secretos?.[rival]) || null,
      honest: null,
      rivalWantsRematch: false,
      problem,
    }
  }

  const notify = () => {
    if (closed) return
    state = build()
    listeners.forEach((f) => f())
  }

  async function look() {
    clearTimeout(timer)
    if (closed || document.hidden) return
    try {
      game = await call<RemoteGame>('GET', `juego/${pass.id}`)
      connected = true
      problem = null
    } catch (e) {
      connected = false
      if (e instanceof ServerError && e.status === 404) {
        problem = 'missing'
        return notify()
      }
    }
    notify()
    // Only ask while something is expected from the rival.
    if (!closed && game?.estado !== 'terminado') timer = setTimeout(look, state.myTurn && connected ? 5000 : 1200)
  }

  async function act(path: string, body: object) {
    try {
      game = (await call<{ juego: RemoteGame }>('POST', `juego/${pass.id}/${path}`, { ...body, nombre: pass.name, ficha: pass.token })).juego
      connected = true
    } catch (e) {
      connected = !(e instanceof ServerError && e.status === 0)
    }
    pending = null
    notify()
    void look()
  }

  const onVisibility = () => void look()
  document.addEventListener('visibilitychange', onVisibility)
  void look()

  return {
    get state() {
      return state
    },
    onChange(f) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    play(n) {
      if (!state.myTurn) return
      pending = n
      notify()
      void act('jugar', { numero: n })
    },
    giveUp: () => void act('rendirse', {}),
    rematch: null,
    leave() {
      closed = true
      clearTimeout(timer)
      listeners.clear()
      document.removeEventListener('visibilitychange', onVisibility)
    },
  }
}
