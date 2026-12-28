import { azar, esLargo, type Largo } from '../juego/numero'

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ'

/** El código empieza con la cantidad de cifras y sigue con cinco letras: 4KMTXR. */
export function nuevaSala(largo: Largo): string {
  let s = String(largo)
  for (let i = 0; i < 5; i++) s += LETRAS[azar(LETRAS.length)]
  return s
}

export function leerSala(texto: string): { sala: string; largo: Largo } | null {
  const sala = texto.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const largo = Number(sala[0])
  return esLargo(largo) && /^\d[A-Z]{5}$/.test(sala) ? { sala, largo } : null
}
