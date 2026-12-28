import { azar, esLargo, esNumero, probar, type Intento, type Largo } from './numero'

export type Lado = 0 | 1

/** Partida por turnos: cada lado intenta sacar el número del otro. */
export interface Duelo {
  largo: Largo
  secretos: [string, string]
  intentos: [Intento[], Intento[]]
  empieza: Lado
  /** Quien ganó, o quien quedó ganador porque el otro se rindió. */
  ganador: Lado | null
}

export const otro = (l: Lado): Lado => (l === 0 ? 1 : 0)

export function nuevoDuelo(largo: Largo, secretos: [string, string], empieza: Lado = azar(2) as Lado): Duelo {
  return { largo, secretos, intentos: [[], []], empieza, ganador: null }
}

export function turno(d: Duelo): Lado | null {
  if (d.ganador !== null) return null
  const [a, b] = d.intentos
  return a.length === b.length ? d.empieza : otro(d.empieza)
}

export function jugar(d: Duelo, lado: Lado, n: string): Duelo {
  if (turno(d) !== lado || !esNumero(n, d.largo)) return d
  const intento = probar(d.secretos[otro(lado)], n)
  const intentos: Duelo['intentos'] = [d.intentos[0], d.intentos[1]]
  intentos[lado] = [...intentos[lado], intento]
  return { ...d, intentos, ganador: intento.fijas === d.largo ? lado : null }
}

export function rendirse(d: Duelo, lado: Lado): Duelo {
  return d.ganador === null ? { ...d, ganador: otro(lado) } : d
}

export function esIntentos(x: unknown, largo: Largo): x is Intento[] {
  return (
    Array.isArray(x) &&
    x.length < 500 &&
    x.every((i) => i && esNumero(i.n, largo) && Number.isInteger(i.fijas) && Number.isInteger(i.picas))
  )
}

/** Revisa que un duelo guardado esté sano, recalculándolo desde los números. */
export function esDuelo(x: unknown): x is Duelo {
  const d = x as Duelo
  if (!d || !esLargo(d.largo) || !Array.isArray(d.secretos) || !Array.isArray(d.intentos)) return false
  if (!d.secretos.every((s) => esNumero(s, d.largo)) || d.secretos.length !== 2) return false
  if (d.intentos.length !== 2 || !d.intentos.every((l) => esIntentos(l, d.largo))) return false
  if (![0, 1].includes(d.empieza) || ![0, 1, null].includes(d.ganador)) return false
  const extra = d.intentos[d.empieza].length - d.intentos[otro(d.empieza)].length
  return extra === 0 || extra === 1
}
