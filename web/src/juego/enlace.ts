import { azar, esNumero } from './numero'

/**
 * Retos que viajan completos dentro del enlace, sin servidor.
 * El contenido va disfrazado para que no se lea a simple vista. No es cifrado: alguien con
 * conocimientos técnicos puede descubrirlo, y la aplicación lo advierte.
 */
export type Mensaje =
  /** «Adivina mi número». */
  | { tipo: 'reto'; id: string; nombre: string; numero: string }
  /** «Saqué el tuyo en n intentos; ahora saca el mío». n = 0 es que se rindió. */
  | { tipo: 'vuelta'; id: string; nombre: string; numero: string; suyos: number }
  /** «Así quedamos». suyos: los de quien envía; tuyos: los de quien recibe. */
  | { tipo: 'final'; id: string; nombre: string; suyos: number; tuyos: number }

const TIPOS = ['reto', 'vuelta', 'final'] as const
const VERSION = 1
export const NOMBRE_MAX = 16

export function limpiarNombre(x: string): string {
  return [...x.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()]
    .slice(0, NOMBRE_MAX)
    .join('')
    .trim()
}

export function nuevoId(): string {
  let id = ''
  for (let i = 0; i < 6; i++) id += '23456789abcdefghjkmnpqrstuvwxyz'[azar(31)]
  return id
}

function disfrazar(bytes: Uint8Array, sal: number): Uint8Array {
  let h = Math.imul(sal + 1, 0x9e3779b1)
  return bytes.map((b) => {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) + 0x6d2b79f5
    return b ^ ((h >>> 16) & 255)
  })
}

function suma(bytes: Uint8Array): number {
  let h = 0x811c9dc5
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193)
  return (h ^ (h >>> 16)) & 0xffff
}

export function codificar(m: Mensaje): string {
  const campos =
    m.tipo === 'reto'
      ? [m.id, m.numero, m.nombre]
      : m.tipo === 'vuelta'
        ? [m.id, m.numero, m.suyos, m.nombre]
        : [m.id, m.suyos, m.tuyos, m.nombre]
  const cuerpo = new TextEncoder().encode(TIPOS.indexOf(m.tipo) + campos.join('|'))
  const control = suma(cuerpo)
  const sal = azar(256)
  const datos = disfrazar(Uint8Array.of(control >> 8, control & 255, ...cuerpo), sal)
  const texto = String.fromCharCode(VERSION, sal, ...datos)
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Devuelve null si el enlace está cortado, cambiado o es de otra versión. */
export function descifrar(texto: string): Mensaje | null {
  try {
    if (texto.length > 200) return null
    const crudo = Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
    if (crudo[0] !== VERSION) return null
    const datos = disfrazar(crudo.subarray(2), crudo[1]!)
    const cuerpo = datos.subarray(2)
    if (suma(cuerpo) !== (datos[0]! << 8) + datos[1]!) return null
    const plano = new TextDecoder('utf-8', { fatal: true }).decode(cuerpo)
    const tipo = TIPOS[Number(plano[0])]
    const [id = '', a = '', b = '', ...resto] = plano.slice(1).split('|')
    if (!/^[a-z0-9]{6}$/.test(id)) return null
    const cuenta = (x: string) => (/^\d{1,3}$/.test(x) ? Number(x) : NaN)
    if (tipo === 'reto') {
      const nombre = limpiarNombre([b, ...resto].join('|'))
      return esNumero(a) && nombre ? { tipo, id, numero: a, nombre } : null
    }
    const nombre = limpiarNombre(resto.join('|'))
    if (!nombre || Number.isNaN(cuenta(b))) return null
    if (tipo === 'vuelta') return esNumero(a) ? { tipo, id, numero: a, suyos: cuenta(b), nombre } : null
    if (tipo === 'final')
      return Number.isNaN(cuenta(a)) ? null : { tipo, id, suyos: cuenta(a), tuyos: cuenta(b), nombre }
    return null
  } catch {
    return null
  }
}

/** Compara dos conteos: -1 si gana a, 1 si gana b, 0 si empatan. Cero intentos es rendirse. */
export function comparar(a: number, b: number): -1 | 0 | 1 {
  const x = a || Infinity
  const y = b || Infinity
  return x === y ? 0 : x < y ? -1 : 1
}
