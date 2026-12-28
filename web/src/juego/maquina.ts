import { azar, calificar, numeroAlAzar, posibles, todos, type Intento, type Largo } from './numero'

export type Nivel = 'facil' | 'media' | 'dificil'
export const NIVELES: readonly Nivel[] = ['facil', 'media', 'dificil']

type Elegir = (max: number) => number

const MUESTRA = 220

/**
 * Elige el siguiente intento de la máquina.
 * - fácil: se le olvidan casi todas las pistas;
 * - media: a veces pasa por alto una pista;
 * - difícil: las usa todas y busca el número que más descarta.
 */
export function pensar(largo: Largo, pistas: readonly Intento[], nivel: Nivel, elegir: Elegir = azar): string {
  if (pistas.length === 0) return numeroAlAzar(largo, elegir)
  const usados = new Set(pistas.map((p) => p.n))

  if (nivel !== 'dificil') {
    const recuerda = nivel === 'facil' ? 45 : 80
    const recordadas = pistas.filter(() => elegir(100) < recuerda)
    const opciones = posibles(largo, recordadas).filter((c) => !usados.has(c))
    return opciones[elegir(opciones.length)] ?? numeroAlAzar(largo, elegir)
  }

  const candidatos = posibles(largo, pistas)
  if (candidatos.length <= 2) return candidatos[0] ?? todos(largo)[0]!
  return masInformativo(candidatos, elegir)
}

/** El candidato cuyas respuestas reparten mejor a los demás (menor tamaño esperado del grupo que queda). */
function masInformativo(candidatos: string[], elegir: Elegir): string {
  const pruebas = muestra(candidatos, MUESTRA, elegir)
  const contra = muestra(candidatos, 1500, elegir)
  const grupos = new Uint16Array(36)
  let mejor = pruebas[0]!
  let menor = Infinity
  for (const p of pruebas) {
    grupos.fill(0)
    for (const c of contra) {
      const r = calificar(c, p)
      grupos[r.fijas * 6 + r.picas]!++
    }
    let costo = 0
    for (const g of grupos) costo += g * g
    if (costo < menor) {
      menor = costo
      mejor = p
    }
  }
  return mejor
}

function muestra<T>(lista: T[], cuantos: number, elegir: Elegir): T[] {
  if (lista.length <= cuantos) return lista
  const copia = lista.slice()
  for (let i = 0; i < cuantos; i++) {
    const j = i + elegir(copia.length - i)
    ;[copia[i], copia[j]] = [copia[j]!, copia[i]!]
  }
  return copia.slice(0, cuantos)
}
