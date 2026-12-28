// Deja la portada ya dibujada dentro del HTML y mete los estilos ahí mismo,
// para que se vea antes de que llegue el JavaScript.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

const destino = process.argv[2]
const { output } = await build({
  configFile: false,
  mode: destino.includes('servidor') ? 'servidor' : 'production',
  logLevel: 'error',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact', development: false } },
  ssr: { noExternal: true },
  build: { ssr: 'src/portada.ts', write: false },
})
const codigo = output.find((f) => f.type === 'chunk' && f.isEntry).code
const { portada: dibujar } = await import(`data:text/javascript;base64,${Buffer.from(codigo).toString('base64')}`)
const portada = dibujar()

const hoja = readdirSync(join(destino, 'assets')).find((f) => f.endsWith('.css'))
const estilos = readFileSync(join(destino, 'assets', hoja), 'utf8').replaceAll('url(./', 'url(./assets/')
const pagina = join(destino, 'index.html')
const antes = readFileSync(pagina, 'utf8')
const html = antes
  .replace(new RegExp(`<link rel="stylesheet"[^>]*${hoja}">`), () => `<style>${estilos}</style>`)
  .replace('<div id="app"></div>', () => `<div id="app" data-dibujada>${portada}</div>`)
if (!html.includes('<style>') || !html.includes('Picas y fijas</h1>')) throw new Error('No se pudo dibujar la portada')
writeFileSync(pagina, html)

const quienLaPide = readdirSync(join(destino, 'assets')).filter((f) => f.endsWith('.js') && readFileSync(join(destino, 'assets', f), 'utf8').includes(hoja))
if (quienLaPide.length) throw new Error(`Todavía piden ${hoja}: ${quienLaPide.join(', ')}`)

// La hoja suelta ya no se usa: se quita también de la lista del service worker.
rmSync(join(destino, 'assets', hoja))
try {
  const sw = join(destino, 'sw.js')
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(`"./assets/${hoja}", `, '').replace(`, "./assets/${hoja}"`, ''))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
