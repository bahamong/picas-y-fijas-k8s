import { render } from 'preact'
import { App } from './app'
import './estilos/base.css'
import './estilos/piezas.css'
import './estilos/pantallas.css'

const raiz = document.getElementById('app')!
raiz.textContent = ''
delete raiz.dataset.dibujada
delete document.documentElement.dataset.ruta
render(<App />, raiz)

if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_SERVIDOR)
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}))
