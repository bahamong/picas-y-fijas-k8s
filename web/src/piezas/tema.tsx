import { useState } from 'preact/hooks'

const oscuroAhora = () => {
  if (typeof document === 'undefined') return false
  const t = document.documentElement.dataset.tema
  return t ? t === 'oscuro' : matchMedia('(prefers-color-scheme: dark)').matches
}

export function BotonTema() {
  const [oscuro, setOscuro] = useState(oscuroAhora)
  return (
    <button
      type="button"
      class="tema"
      onClick={() => {
        const tema = oscuro ? 'claro' : 'oscuro'
        document.documentElement.dataset.tema = tema
        try {
          localStorage.setItem('pyf2:tema', tema)
        } catch {
          // Sin permiso para guardar: vale para esta visita.
        }
        setOscuro(!oscuro)
      }}
    >
      {oscuro ? 'Cuaderno' : 'Tablero'}
      <span class="solo-lector"> (cambiar al tema {oscuro ? 'claro' : 'oscuro'})</span>
    </button>
  )
}
