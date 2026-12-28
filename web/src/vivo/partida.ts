import { azar, calificar, cuadra, esNumero, type Intento, type Largo } from '../juego/numero'
import type { EstadoVivo, IntentoVivo } from './tipos'

/**
 * Partida en vivo entre dos equipos, sin árbitro.
 *
 * Cada equipo publica su ficha completa cada vez que algo cambia o que se reconecta, así que perder
 * un mensaje o recargar la página no daña la partida. Al empezar, cada uno entrega un sello (huella
 * SHA-256 de su número); al terminar muestra el número, y el otro comprueba el sello y las respuestas.
 */
export interface Ficha {
  v: 1
  yo: string
  /** A quién reconoce como rival; null si aún no tiene. */
  para: string | null
  nombre: string
  largo: Largo
  ronda: number
  sello: string
  semilla: number
  intentos: string[]
  /** [fijas, picas] de cada intento del rival. */
  respuestas: [number, number][]
  rendido: boolean
  numero?: string
  sal?: string
  /** Cómo terminó mi ronda anterior, por si el rival perdió la conexión justo en ese momento. */
  previa?: Ficha
}

export type Sobre = Ficha | { v: 1; llena: true }

/** Lo que se guarda para poder volver después de recargar. */
export interface Guardado {
  mia: Ficha
  numero: string
  sal: string
  rival: Ficha | null
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export async function sellar(numero: string, sal: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + numero))))
}

function esFicha(x: unknown): x is Ficha {
  const f = x as Ficha
  return (
    !!f &&
    f.v === 1 &&
    typeof f.yo === 'string' &&
    (f.para === null || typeof f.para === 'string') &&
    typeof f.nombre === 'string' &&
    f.nombre.length <= 40 &&
    Number.isInteger(f.ronda) &&
    typeof f.sello === 'string' &&
    Number.isInteger(f.semilla) &&
    Array.isArray(f.intentos) &&
    f.intentos.length < 500 &&
    f.intentos.every((n) => esNumero(n, f.largo)) &&
    Array.isArray(f.respuestas) &&
    f.respuestas.every((r) => Array.isArray(r) && r.length === 2 && r.every((n) => Number.isInteger(n) && n >= 0 && n <= f.largo))
  )
}

export const esGuardado = (x: unknown): x is Guardado => {
  const g = x as Guardado
  return !!g && esFicha(g.mia) && esNumero(g.numero, g.mia.largo) && typeof g.sal === 'string' && (g.rival === null || esFicha(g.rival))
}

const empiezaCon = <T>(lista: readonly T[], inicio: readonly T[]) =>
  lista.length >= inicio.length && inicio.every((x, i) => String(lista[i]) === String(x))

export class Partida {
  private rival: Ficha | null
  private siguiente: Ficha | null = null
  private honesto: boolean | null = null
  /** En una revancha solo se acepta a la misma persona. */
  private idAnterior: string | null = null
  private nombreAnterior: string | null = null
  private ultimo = new Map<string, string>()
  conectados = new Set<string>()
  problema: EstadoVivo['problema'] = null

  private constructor(
    private mia: Ficha,
    private numero: string,
    private sal: string,
    rival: Ficha | null,
    private enviar: (s: Sobre, a: string) => void,
    private avisar: () => void,
  ) {
    this.rival = rival
    if (rival) void this.comprobar()
  }

  static async crear(
    datos: { nombre: string; numero: string; largo: Largo },
    enviar: (s: Sobre, a: string) => void,
    avisar: () => void,
  ): Promise<Partida> {
    const sal = hex(crypto.getRandomValues(new Uint8Array(16)))
    const mia: Ficha = {
      v: 1,
      yo: hex(crypto.getRandomValues(new Uint8Array(8))),
      para: null,
      nombre: datos.nombre,
      largo: datos.largo,
      ronda: 1,
      sello: await sellar(datos.numero, sal),
      semilla: azar(2 ** 30),
      intentos: [],
      respuestas: [],
      rendido: false,
    }
    return new Partida(mia, datos.numero, sal, null, enviar, avisar)
  }

  static retomar(g: Guardado, enviar: (s: Sobre, a: string) => void, avisar: () => void): Partida {
    return new Partida(g.mia, g.numero, g.sal, g.rival, enviar, avisar)
  }

  guardado(): Guardado {
    return { mia: this.mia, numero: this.numero, sal: this.sal, rival: this.rival }
  }

  entra(equipo: string) {
    this.conectados.add(equipo)
    this.ultimo.delete(equipo)
    this.publicar()
    this.avisar()
  }

  sale(equipo: string) {
    this.conectados.delete(equipo)
    this.ultimo.delete(equipo)
    this.avisar()
  }

  recibir(x: unknown, de: string) {
    if ((x as { llena?: true })?.llena) {
      if (!this.rival) this.problema = 'llena'
      return this.avisar()
    }
    if (!esFicha(x) || x.largo !== this.mia.largo) {
      if (typeof (x as Ficha)?.v === 'number' && (x as Ficha).v !== 1) this.problema = 'version'
      return this.avisar()
    }
    if (x.yo === this.mia.yo) return
    const esperado = this.rival?.yo ?? this.idAnterior
    if (esperado && esperado !== x.yo) {
      this.conectados.delete(de)
      this.enviar({ v: 1, llena: true }, de)
      return this.avisar()
    }
    if (x.para !== null && x.para !== this.mia.yo) {
      this.conectados.delete(de)
      this.problema = 'llena'
      return this.avisar()
    }
    if (x.ronda < this.mia.ronda) return this.publicar()
    if (x.ronda > this.mia.ronda) {
      if (this.ganador() === null && esFicha(x.previa) && x.previa.ronda === this.mia.ronda) this.mezclar(x.previa)
      if (this.ganador() !== null) {
        this.siguiente = x
        this.publicar()
      }
      return this.avisar()
    }
    this.mezclar(x)
    this.publicar()
    this.avisar()
  }

  /** Incorpora solo lo que respeta el turno y no cambia lo ya jugado. */
  private mezclar(x: Ficha) {
    if (!this.rival) this.rival = { ...x, intentos: [], respuestas: [], rendido: false }
    const r = this.rival
    if (x.sello !== r.sello || x.semilla !== r.semilla) return
    const terminada = this.ganador() !== null

    if (!terminada && empiezaCon(x.respuestas, r.respuestas))
      r.respuestas = x.respuestas.slice(0, this.mia.intentos.length)

    const cupo = this.mia.intentos.length + (this.empiezoYo() ? 0 : 1)
    if (this.ganador() === null && empiezaCon(x.intentos, r.intentos) && x.intentos.length <= cupo) {
      for (const n of x.intentos.slice(r.intentos.length)) {
        const c = calificar(this.numero, n)
        r.intentos = [...r.intentos, n]
        this.mia = { ...this.mia, respuestas: [...this.mia.respuestas, [c.fijas, c.picas]] }
      }
    }
    if (this.ganador() === null) r.rendido = x.rendido === true
    if (typeof x.numero === 'string' && typeof x.sal === 'string' && !r.numero) {
      r.numero = x.numero
      r.sal = x.sal
    }
    void this.comprobar()
  }

  private async comprobar() {
    const r = this.rival
    if (!r?.numero || !r.sal || this.honesto !== null) return
    const bien = esNumero(r.numero, r.largo) && (await sellar(r.numero, r.sal)) === r.sello
    if (this.rival !== r) return
    this.honesto = bien && cuadra(r.numero, this.misCalificados())
    this.avisar()
  }

  private misCalificados(): Intento[] {
    return this.mia.intentos.flatMap((n, i) => {
      const c = this.rival?.respuestas[i]
      return c ? [{ n, fijas: c[0], picas: c[1] }] : []
    })
  }

  private empiezoYo(): boolean {
    const r = this.rival!
    const menor = this.mia.yo < r.yo
    return ((this.mia.semilla ^ r.semilla) & 1) === 0 ? menor : !menor
  }

  private ganador(): 'yo' | 'rival' | null {
    const r = this.rival
    if (!r) return null
    const gana = (l: [number, number][]) => l.some(([f]) => f === this.mia.largo)
    if (gana(r.respuestas) || r.rendido) return 'yo'
    if (gana(this.mia.respuestas) || this.mia.rendido) return 'rival'
    return null
  }

  private miTurno(): boolean {
    if (!this.rival || this.ganador() !== null) return false
    const mios = this.mia.intentos.length
    const suyos = this.rival.intentos.length
    return this.empiezoYo() ? mios === suyos : mios < suyos
  }

  jugar(n: string) {
    if (!this.miTurno() || !esNumero(n, this.mia.largo)) return
    this.mia = { ...this.mia, intentos: [...this.mia.intentos, n] }
    this.publicar()
    this.avisar()
  }

  rendirse() {
    if (!this.rival || this.ganador() !== null) return
    this.mia = { ...this.mia, rendido: true }
    this.publicar()
    this.avisar()
  }

  async revancha(numero: string) {
    if (this.ganador() === null || !esNumero(numero, this.mia.largo)) return
    const sal = hex(crypto.getRandomValues(new Uint8Array(16)))
    const sello = await sellar(numero, sal)
    const { previa: _, ...cierre } = this.mia
    this.mia = {
      ...this.mia,
      previa: { ...cierre, numero: this.numero, sal: this.sal },
      ronda: this.mia.ronda + 1,
      sello,
      semilla: azar(2 ** 30),
      intentos: [],
      respuestas: [],
      rendido: false,
    }
    this.numero = numero
    this.sal = sal
    this.honesto = null
    const anterior = this.rival!
    this.rival = null
    this.nombreAnterior = anterior.nombre
    this.idAnterior = anterior.yo
    if (this.siguiente) {
      const s = this.siguiente
      this.siguiente = null
      this.mezclar(s)
    }
    this.publicar()
    this.avisar()
  }

  /** Envía la ficha a cada equipo conectado, solo si cambió desde la última vez. */
  private publicar() {
    const fin = this.ganador() !== null
    const para = this.rival?.yo ?? this.idAnterior
    const ficha: Ficha = { ...this.mia, para, ...(fin ? { numero: this.numero, sal: this.sal } : {}) }
    const texto = JSON.stringify(ficha)
    for (const e of this.conectados) {
      if (this.ultimo.get(e) === texto) continue
      this.ultimo.set(e, texto)
      this.enviar(ficha, e)
    }
  }

  estado(): EstadoVivo {
    const r = this.rival
    const g = this.ganador()
    const mios: IntentoVivo[] = this.mia.intentos.map((n, i) => {
      const c = r?.respuestas[i]
      return c ? { n, fijas: c[0], picas: c[1] } : { n }
    })
    const suyos: IntentoVivo[] = (r?.intentos ?? []).map((n, i) => {
      const [fijas, picas] = this.mia.respuestas[i]!
      return { n, fijas, picas }
    })
    return {
      fase: !r ? 'esperando' : g === null ? 'jugando' : 'terminada',
      conectado: this.conectados.size > 0,
      rival: r?.nombre ?? this.nombreAnterior,
      largo: this.mia.largo,
      miNumero: this.numero,
      mios,
      suyos,
      miTurno: this.miTurno(),
      gane: g === null ? null : g === 'yo',
      porRendirse: g !== null && (this.mia.rendido || !!r?.rendido),
      numeroRival: g === null ? null : (r?.numero ?? null),
      honesto: this.honesto,
      rivalQuiereRevancha: this.siguiente !== null,
      problema: this.problema,
    }
  }
}
