import { useEffect, useState } from 'preact/hooks'

let escribir: (t: string) => void = () => {}

/** Dice algo a quien usa lector de pantalla. */
export const anunciar = (texto: string) => escribir(texto)

export function Anuncios() {
  const [texto, setTexto] = useState('')
  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>
    escribir = (t) => {
      setTexto('')
      clearTimeout(reloj)
      reloj = setTimeout(() => setTexto(t), 60)
    }
    return () => clearTimeout(reloj)
  }, [])
  return (
    <div class="solo-lector" role="status" aria-live="polite">
      {texto}
    </div>
  )
}
