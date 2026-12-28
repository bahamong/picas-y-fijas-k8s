import { esFecha } from '../juego/dia'
import { esLargo, type Largo } from '../juego/numero'
import { guardar, leer } from './almacen'

export type Modo = 'solo' | 'dia' | 'maquina' | 'enlace' | 'vivo'

export interface Marca {
  modo: Modo
  largo: Largo
  /** Intentos usados. */
  i: number
  /** Si sacó el número o ganó el duelo. */
  g: boolean
  /** Día del calendario en que se jugó. */
  f: string
}

const TOPE = 1000
const MODOS: readonly string[] = ['solo', 'dia', 'maquina', 'enlace', 'vivo']

const sanas = (x: unknown): x is Marca[] => Array.isArray(x)
const sana = (m: Marca) =>
  m && MODOS.includes(m.modo) && esLargo(m.largo) && Number.isInteger(m.i) && m.i >= 0 && typeof m.g === 'boolean' && esFecha(m.f)

export function leerMarcas(): Marca[] {
  return (leer('marcas', sanas) ?? []).filter(sana)
}

export function anotar(m: Marca): void {
  const lista = leerMarcas()
  // El número del día cuenta una sola vez por fecha.
  if (m.modo === 'dia' && lista.some((x) => x.modo === 'dia' && x.f === m.f)) return
  guardar('marcas', [...lista, m].slice(-TOPE))
}

export interface Resumen {
  jugadas: number
  ganadas: number
  mejor: number | null
  promedio: number | null
  /** Cuántas veces se sacó en 1, 2, 3… intentos; la última casilla junta el resto. */
  reparto: number[]
}

export const CASILLAS = 10

export function resumir(marcas: readonly Marca[]): Resumen {
  const ganadas = marcas.filter((m) => m.g && m.i > 0)
  const reparto = Array<number>(CASILLAS).fill(0)
  for (const m of ganadas) reparto[Math.min(m.i, CASILLAS) - 1]!++
  return {
    jugadas: marcas.length,
    ganadas: ganadas.length,
    mejor: ganadas.length ? Math.min(...ganadas.map((m) => m.i)) : null,
    promedio: ganadas.length ? ganadas.reduce((s, m) => s + m.i, 0) / ganadas.length : null,
    reparto,
  }
}
