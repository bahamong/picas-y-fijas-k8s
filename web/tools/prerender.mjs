// Leaves the home page already drawn inside the HTML, once per language, and puts the styles there too,
// so it can be seen before the JavaScript arrives.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'

const target = process.argv[2]
const { output } = await build({
  configFile: false,
  mode: target.includes('server') ? 'server' : 'production',
  logLevel: 'error',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact', development: false } },
  ssr: { noExternal: true },
  build: { ssr: 'src/prerender.ts', write: false },
})
const code = output.find((f) => f.type === 'chunk' && f.isEntry).code
const { prerender } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
const home = prerender().join('')

const assets = join(target, 'assets')
const sheet = readdirSync(assets).find((f) => f.endsWith('.css'))
const styles = readFileSync(join(assets, sheet), 'utf8').replaceAll('url(./', 'url(./assets/')
const page = join(target, 'index.html')
const html = readFileSync(page, 'utf8')
  .replace(new RegExp(`<link rel="stylesheet"[^>]*${sheet}">`), () => `<style>${styles}</style>`)
  .replace('<div id="app"></div>', () => `<div id="app" data-prerendered>${home}</div>`)
if (!html.includes('<style>') || !html.includes('Bulls and Cows</h1>') || !html.includes('Picas y fijas</h1>')) throw new Error('The home page could not be drawn')
writeFileSync(page, html)

const wanted = readdirSync(assets).filter((f) => f.endsWith('.js') && readFileSync(join(assets, f), 'utf8').includes(sheet))
if (wanted.length) throw new Error(`Still requesting ${sheet}: ${wanted.join(', ')}`)

// The separate stylesheet is no longer used: it also leaves the service worker's list.
rmSync(join(assets, sheet))
try {
  const sw = join(target, 'sw.js')
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(`"./assets/${sheet}", `, '').replace(`, "./assets/${sheet}"`, ''))
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
