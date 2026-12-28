import { numeroAlAzar, type Intento } from './numero'

/** El primer número del día. */
const INICIO = Date.UTC(2026, 11, 28)

/** Fecha del calendario de la persona, no la de Londres. */
export function fechaDe(d: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

export function esFecha(f: unknown): f is string {
  return typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f))
}

export function ordinal(fecha: string): number {
  return Math.round((Date.parse(fecha + 'T00:00:00Z') - INICIO) / 86_400_000) + 1
}

/** Generador con semilla: la misma fecha da el mismo número en todos los equipos. */
function semilla(texto: string): (max: number) => number {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (max) => {
    h = (h + 0x6d2b79f5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % max
  }
}

export function numeroDelDia(fecha: string): string {
  return numeroAlAzar(4, semilla('picas y fijas ' + fecha))
}

/** Días seguidos resueltos hasta hoy; si hoy no se ha jugado, cuenta hasta ayer. */
export function racha(resueltos: ReadonlySet<string>, hoy: string): number {
  let dia = Date.parse(hoy + 'T00:00:00Z')
  const clave = () => new Date(dia).toISOString().slice(0, 10)
  if (!resueltos.has(clave())) dia -= 86_400_000
  let n = 0
  while (resueltos.has(clave())) {
    n++
    dia -= 86_400_000
  }
  return n
}

export function textoParaCompartir(titulo: string, intentos: readonly Intento[], url: string): string {
  const filas = intentos.map((i) =>
    i.fijas + i.picas ? '🟡'.repeat(i.fijas) + '⚪'.repeat(i.picas) : '✖️',
  )
  return [titulo, ...filas, url].join('\n')
}

