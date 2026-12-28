/**
 * Guardado en el equipo de la persona. Nunca falla hacia afuera: si el navegador no deja guardar
 * o los datos están dañados, el juego sigue con lo que haya en memoria.
 */
const PREFIJO = 'pyf2:'
const respaldo = new Map<string, string>()

/** false cuando el navegador no permite guardar (modo privado, espacio lleno, cookies bloqueadas). */
export let guardaDeVerdad = true

export function leer<T>(clave: string, sano: (x: unknown) => x is T): T | null {
  let texto: string | null = respaldo.get(clave) ?? null
  if (texto === null) {
    try {
      texto = localStorage.getItem(PREFIJO + clave)
    } catch {
      guardaDeVerdad = false
    }
  }
  if (texto === null) return null
  try {
    const dato: unknown = JSON.parse(texto)
    if (sano(dato)) return dato
  } catch {
    // Dato dañado: se descarta abajo.
  }
  olvidar(clave)
  return null
}

export function guardar(clave: string, dato: unknown): void {
  const texto = JSON.stringify(dato)
  try {
    localStorage.setItem(PREFIJO + clave, texto)
    respaldo.delete(clave)
  } catch {
    guardaDeVerdad = false
    respaldo.set(clave, texto)
  }
}

export function olvidar(clave: string): void {
  respaldo.delete(clave)
  try {
    localStorage.removeItem(PREFIJO + clave)
  } catch {
    guardaDeVerdad = false
  }
}

export function olvidarTodo(): void {
  respaldo.clear()
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO)) localStorage.removeItem(k)
  } catch {
    guardaDeVerdad = false
  }
}

export const esTexto = (x: unknown): x is string => typeof x === 'string'
