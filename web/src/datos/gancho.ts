import { useCallback, useEffect, useState } from 'preact/hooks'
import { esTexto, guardar, leer } from './almacen'

/** Quienes muestran cada dato, para que todos cambien a la vez. */
const oyentes = new Map<string, Set<(dato: unknown) => void>>()

/** Estado que se guarda solo en cada cambio, se comparte entre componentes y se recupera al volver a abrir. */
export function useGuardado<T>(clave: string, sano: (x: unknown) => x is T, inicial: () => T): [T, (x: T) => void] {
  const [caja, setCaja] = useState(() => ({ clave, dato: leer(clave, sano) ?? inicial() }))
  let actual = caja
  if (caja.clave !== clave) {
    actual = { clave, dato: leer(clave, sano) ?? inicial() }
    setCaja(actual)
  }
  useEffect(() => {
    const lista = oyentes.get(clave) ?? new Set()
    oyentes.set(clave, lista)
    const oir = (dato: unknown) => setCaja({ clave, dato: dato as T })
    lista.add(oir)
    return () => void lista.delete(oir)
  }, [clave])
  const cambiar = useCallback(
    (dato: T) => {
      guardar(clave, dato)
      setCaja({ clave, dato })
      oyentes.get(clave)?.forEach((f) => f(dato))
    },
    [clave],
  )
  return [actual.dato, cambiar]
}

export const useNombre = () => useGuardado('nombre', esTexto, () => '')
const esSiNo = (x: unknown): x is boolean => typeof x === 'boolean'
export const useAyudas = () => useGuardado('ayudas', esSiNo, () => false)
