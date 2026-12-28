import { esIntentos } from '../juego/duelo'
import { comparar, type Mensaje } from '../juego/enlace'
import { esNumero, type Intento, type Largo } from '../juego/numero'
import { esNotas, SIN_NOTAS, type Notas } from '../piezas/teclado'
import { leer } from './almacen'

/** Un reto por enlace visto desde este equipo. */
export interface Reto {
  id: string
  /** Si lo empecé yo o me lo mandaron. */
  mio: boolean
  rival: string | null
  miNumero: string | null
  suNumero: string | null
  intentos: Intento[]
  rendido: boolean
  /** Intentos que usó la otra persona con mi número; 0 si se rindió, null si no se sabe. */
  suyos: number | null
  notas: Notas
  /** Última actividad. */
  t: number
}

const TOPE = 40
export const CLAVE_RETOS = 'retos'
export const esRetos = (x: unknown): x is Reto[] => Array.isArray(x)

const nulo = (x: unknown, f: (x: unknown) => boolean) => x === null || f(x)
function sano(r: Reto): boolean {
  return (
    !!r &&
    typeof r.id === 'string' &&
    typeof r.mio === 'boolean' &&
    nulo(r.rival, (x) => typeof x === 'string') &&
    nulo(r.miNumero, (x) => esNumero(x)) &&
    nulo(r.suNumero, (x) => esNumero(x)) &&
    (r.suNumero === null ? Array.isArray(r.intentos) && r.intentos.length === 0 : esIntentos(r.intentos, r.suNumero.length as Largo)) &&
    nulo(r.suyos, (x) => Number.isInteger(x)) &&
    typeof r.rendido === 'boolean' &&
    esNotas(r.notas) &&
    typeof r.t === 'number'
  )
}

export const depurar = (l: Reto[]) => l.filter(sano)
export const leerRetos = () => depurar(leer(CLAVE_RETOS, esRetos) ?? [])

export const poner = (l: Reto[], r: Reto): Reto[] => [{ ...r, t: Date.now() }, ...l.filter((x) => x.id !== r.id)].slice(0, TOPE)

export const retoNuevo = (id: string, miNumero: string): Reto => ({
  id,
  mio: true,
  rival: null,
  miNumero,
  suNumero: null,
  intentos: [],
  rendido: false,
  suyos: null,
  notas: SIN_NOTAS,
  t: 0,
})

/** Incorpora un enlace recibido sin perder lo que ya se había jugado. */
export function recibir(l: Reto[], m: Mensaje): Reto {
  const previo = l.find((r) => r.id === m.id)
  const base: Reto = previo ?? { ...retoNuevo(m.id, '012'), miNumero: null, mio: m.tipo === 'vuelta' }
  if (m.tipo === 'reto') return previo ?? { ...base, rival: m.nombre, suNumero: m.numero }
  if (m.tipo === 'vuelta')
    return previo && (!previo.mio || previo.suNumero) ? previo : { ...base, rival: m.nombre, suNumero: m.numero, suyos: m.suyos }
  return previo?.mio ? previo : { ...base, rival: m.nombre, suyos: m.suyos }
}

export const acabado = (r: Reto) => r.rendido || (!!r.suNumero && r.intentos.at(-1)?.fijas === r.suNumero.length)
/** Lo que se manda: 0 significa que me rendí. */
export const misIntentos = (r: Reto) => (r.rendido ? 0 : r.intentos.length)

export type Paso = 'enviar' | 'jugar' | 'devolver' | 'esperar' | 'resultado'
export function pasoDe(r: Reto): Paso {
  if (!r.suNumero) return r.mio ? 'enviar' : 'resultado'
  if (!acabado(r)) return 'jugar'
  if (r.suyos !== null) return 'resultado'
  return r.miNumero ? 'esperar' : 'devolver'
}

export const resultado = (r: Reto) => (r.suyos === null ? null : comparar(misIntentos(r), r.suyos))
