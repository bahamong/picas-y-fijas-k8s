import { render } from 'preact'
import { App } from './app'
import { migrate } from './data/migrate'
import './styles/base.css'
import './styles/components.css'
import './styles/screens.css'
import './styles/feedback.css'

migrate()

const root = document.getElementById('app')!
root.textContent = ''
delete root.dataset.prerendered
delete document.documentElement.dataset.route
render(<App />, root)

// Safari on iPhone only shows the pressed state if the page listens for touches.
addEventListener('touchstart', () => {}, { passive: true })

if ('serviceWorker' in navigator && import.meta.env.PROD && !import.meta.env.VITE_SERVER)
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}))
