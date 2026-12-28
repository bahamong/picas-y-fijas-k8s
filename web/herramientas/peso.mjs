// Falla si el sitio pasa de los límites de peso. Mide lo que de verdad viaja: comprimido con gzip.
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const LIMITES = { 'JavaScript inicial': 30, 'Primera carga completa': 85, 'Modo en vivo (aparte)': 70 }
const peso = (f) => {
  const b = readFileSync('dist/' + f)
  return /\.(woff2|png)$/.test(f) ? b.length : gzipSync(b).length
}
const archivos = readdirSync('dist/assets').map((f) => 'assets/' + f)
const suma = (filtro) => archivos.filter((f) => filtro.test(f)).reduce((s, f) => s + peso(f), 0)
const js = suma(/index-.*\.js$/)
const medidas = {
  'JavaScript inicial': js,
  'Primera carga completa': js + peso('index.html') + suma(/\.woff2$/),
  'Modo en vivo (aparte)': suma(/(vivo|directa)-.*\.js$/),
}
let mal = false
for (const [nombre, limite] of Object.entries(LIMITES)) {
  const kb = medidas[nombre] / 1000
  if (kb === 0) throw new Error('No se encontró nada que medir en: ' + nombre)
  const pasa = kb <= limite
  mal ||= !pasa
  console.log(`${pasa ? 'bien ' : 'PASA '} ${nombre}: ${kb.toFixed(1)} KB de ${limite} KB`)
}
if (mal) process.exit(1)
