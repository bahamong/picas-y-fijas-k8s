/** Reglas básicas: qué número es válido y cuántas picas y fijas tiene un intento. */

export type Largo = 3 | 4 | 5
export const LARGOS: readonly Largo[] = [3, 4, 5]

export interface Intento {
  n: string
  fijas: number
  picas: number
}

export function esLargo(x: unknown): x is Largo {
  return x === 3 || x === 4 || x === 5
}

export function esNumero(n: unknown, largo?: number): n is string {
  if (typeof n !== 'string' || !/^\d{3,5}$/.test(n)) return false
  if (largo !== undefined && n.length !== largo) return false
  return new Set(n).size === n.length
}

export function calificar(secreto: string, intento: string): { fijas: number; picas: number } {
  let fijas = 0
  let picas = 0
  for (let i = 0; i < intento.length; i++) {
    const c = intento[i]!
    if (secreto[i] === c) fijas++
    else if (secreto.includes(c)) picas++
  }
  return { fijas, picas }
}

export function probar(secreto: string, n: string): Intento {
  return { n, ...calificar(secreto, n) }
}

/** Entero uniforme en [0, max) con el generador seguro del navegador. */
export function azar(max: number): number {
  const tope = Math.floor(0x1_0000_0000 / max) * max
  const caja = new Uint32Array(1)
  do crypto.getRandomValues(caja)
  while (caja[0]! >= tope)
  return caja[0]! % max
}

export function numeroAlAzar(largo: Largo, elegir: (max: number) => number = azar): string {
  const bolsa = [...'0123456789']
  let n = ''
  for (let i = 0; i < largo; i++) n += bolsa.splice(elegir(bolsa.length), 1)[0]
  return n
}

const memoria = new Map<Largo, string[]>()

/** Todos los números posibles de ese largo: 720, 5.040 o 30.240. */
export function todos(largo: Largo): string[] {
  let lista = memoria.get(largo)
  if (!lista) {
    lista = []
    const armar = (n: string) => {
      if (n.length === largo) return void lista!.push(n)
      for (const d of '0123456789') if (!n.includes(d)) armar(n + d)
    }
    armar('')
    memoria.set(largo, lista)
  }
  return lista
}

export function cuadra(candidato: string, pistas: readonly Intento[]): boolean {
  return pistas.every((p) => {
    const r = calificar(candidato, p.n)
    return r.fijas === p.fijas && r.picas === p.picas
  })
}

export function posibles(largo: Largo, pistas: readonly Intento[]): string[] {
  return todos(largo).filter((c) => cuadra(c, pistas))
}

/** Cuántos números seguían siendo posibles después de cada intento. */
export function repaso(largo: Largo, intentos: readonly Intento[]): number[] {
  let quedan = todos(largo)
  return intentos.map((i) => {
    quedan = quedan.filter((c) => cuadra(c, [i]))
    return quedan.length
  })
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function enPalabras({ fijas, picas }: { fijas: number; picas: number }): string {
  const f = plural(fijas, 'fija', 'fijas')
  const p = plural(picas, 'pica', 'picas')
  if (fijas && picas) return `${f} y ${p}`
  if (fijas) return f
  if (picas) return p
  return 'ni picas ni fijas'
}

export const intentosEnPalabras = (n: number) => plural(n, 'intento', 'intentos')
