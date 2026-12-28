import { useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks'
import type { Largo } from '../juego/numero'
import { anunciar } from './anuncio'

type Celdas = (string | null)[]
interface Estado {
  celdas: Celdas
  sel: number
  aviso: string | null
}
type Accion = { a: 'poner'; d: string } | { a: 'borrar' } | { a: 'elegir'; i: number } | { a: 'fijar'; celdas: Celdas }

const vacio = (largo: number): Estado => ({ celdas: Array<null>(largo).fill(null), sel: 0, aviso: null })

export function paso(e: Estado, x: Accion): Estado {
  switch (x.a) {
    case 'poner': {
      if (e.celdas.includes(x.d)) {
        if (e.celdas[e.sel] === x.d) return { ...e, sel: Math.min(e.sel + 1, e.celdas.length - 1), aviso: null }
        return { ...e, aviso: `El ${x.d} ya está. Las cifras no se repiten.` }
      }
      const celdas = e.celdas.slice()
      celdas[e.sel] = x.d
      const sigue = celdas.indexOf(null, e.sel)
      const libre = sigue >= 0 ? sigue : celdas.indexOf(null)
      return { celdas, sel: libre >= 0 ? libre : Math.min(e.sel + 1, celdas.length - 1), aviso: null }
    }
    case 'borrar': {
      const celdas = e.celdas.slice()
      let i = e.sel
      if (celdas[i] === null) while (i > 0 && celdas[i] === null) i--
      celdas[i] = null
      return { celdas, sel: i, aviso: null }
    }
    case 'elegir':
      return { ...e, sel: x.i, aviso: null }
    case 'fijar':
      return { celdas: x.celdas, sel: x.celdas.includes(null) ? x.celdas.indexOf(null) : x.celdas.length - 1, aviso: null }
  }
}

export interface Cifras extends Estado {
  largo: Largo
  completo: string | null
  poner(d: string): void
  borrar(): void
  elegir(i: number): void
  fijar(n: string): void
  vaciar(): void
  enviar(): void
  anotar?: ((d: string) => void) | undefined
}

interface Opciones {
  activo?: boolean
  alEnviar(n: string): void
  /** Mayúsculas + cifra: marcar la cifra en las notas. */
  anotar?: (d: string) => void
}

/** El número que se está escribiendo, con teclado físico incluido. */
export function useCifras(largo: Largo, { activo = true, alEnviar, anotar }: Opciones): Cifras {
  const [e, dar] = useReducer(paso, largo, vacio)
  const estado = e.celdas.length === largo ? e : vacio(largo)
  const completo = estado.celdas.includes(null) ? null : estado.celdas.join('')

  useEffect(() => {
    if (e.celdas.length !== largo) dar({ a: 'fijar', celdas: Array<null>(largo).fill(null) })
  }, [largo])
  useEffect(() => {
    if (e.aviso) anunciar(e.aviso)
  }, [e.aviso])

  const cifras: Cifras = {
    ...estado,
    largo,
    completo,
    poner: (d) => dar({ a: 'poner', d }),
    borrar: () => dar({ a: 'borrar' }),
    elegir: (i) => dar({ a: 'elegir', i }),
    fijar: (n) => dar({ a: 'fijar', celdas: [...n] }),
    vaciar: () => dar({ a: 'fijar', celdas: Array<null>(largo).fill(null) }),
    enviar: () => {
      if (completo) alEnviar(completo)
      else anunciar(`Faltan cifras: son ${largo}.`)
    },
    anotar,
  }

  const ultimo = useRef({ cifras, activo })
  ultimo.current = { cifras, activo }
  useLayoutEffect(() => {
    const f = (ev: KeyboardEvent) => {
      const { cifras: c, activo } = ultimo.current
      if (!activo || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const en = ev.target as HTMLElement
      if (en.closest?.('input, textarea, select')) return
      const d = /^(?:Digit|Numpad)(\d)$/.exec(ev.code)?.[1] ?? (/^\d$/.test(ev.key) ? ev.key : undefined)
      if (d) {
        if (ev.shiftKey && c.anotar && !/^\d$/.test(ev.key)) c.anotar(d)
        else c.poner(d)
      } else if (ev.key === 'Backspace') c.borrar()
      else if (ev.key === 'ArrowLeft' && c.sel > 0) c.elegir(c.sel - 1)
      else if (ev.key === 'ArrowRight' && c.sel < c.largo - 1) c.elegir(c.sel + 1)
      else if (ev.key === 'Enter' && (!en.closest?.('button, a, summary') || (c.completo && en.closest('.tecla, .casilla')))) c.enviar()
      else return
      ev.preventDefault()
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])
  return cifras
}
