import { render } from 'preact'
import { App } from './app'
import './estilos/base.css'
import './estilos/piezas.css'
import './estilos/pantallas.css'
import './estilos/respuesta.css'

const raiz = document.getElementById('app')!
raiz.textContent = ''
delete raiz.dataset.dibujada
delete document.documentElement.dataset.ruta
render(<App />, raiz)

// Safari en iPhone solo pinta el botón al tocarlo si la página escucha los toques.
addEventListener('touchstart', () => {}, { passive: true })

if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_SERVIDOR)
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}))
