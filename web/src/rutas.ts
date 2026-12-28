import { useEffect, useState } from 'preact/hooks'

const leerRuta = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)

/** Navegación con el fragmento de la dirección: funciona en cualquier alojamiento y nada de él llega al servidor. */
export function useRuta(): string[] {
  const [ruta, setRuta] = useState(leerRuta)
  useEffect(() => {
    const f = () => {
      setRuta(leerRuta())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return ruta
}

export const ir = (ruta: string) => void (location.hash = '#/' + ruta)
export const cambiarPor = (ruta: string) => location.replace('#/' + ruta)
export const direccion = (ruta: string) => location.href.split('#')[0] + '#/' + ruta
