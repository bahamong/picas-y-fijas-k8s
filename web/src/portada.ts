import { h } from 'preact'
import { renderToString } from 'preact-render-to-string'
import { Inicio } from './pantallas/inicio'

/** La portada en HTML. Solo se usa al construir el sitio (herramientas/portada.mjs). */
export const portada = () => renderToString(h(Inicio, {}))
