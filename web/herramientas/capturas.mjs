// Saca de nuevo las capturas del README: npm run build && npm run capturas
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const sitio = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'error' })
const url = 'http://localhost:4174/'

const partidas = {
  'pyf2:solo:4': {
    largo: 4,
    secreto: '8310',
    intentos: [
      { n: '1234', fijas: 0, picas: 2 },
      { n: '5678', fijas: 0, picas: 1 },
      { n: '3815', fijas: 1, picas: 2 },
    ],
    notas: '-oxoxx----',
    rendido: false,
  },
  'pyf2:maquina': {
    nivel: 'media',
    largo: 4,
    notas: '----------',
    duelo: {
      largo: 4,
      secretos: ['8135', '4271'],
      empieza: 0,
      ganador: null,
      intentos: [
        [
          { n: '1234', fijas: 1, picas: 2 },
          { n: '5678', fijas: 1, picas: 0 },
        ],
        [
          { n: '0123', fijas: 1, picas: 1 },
          { n: '5137', fijas: 2, picas: 1 },
        ],
      ],
    },
  },
}

const celular = { width: 390, height: 760 }
const capturas = [
  ['inicio', '', 'light', celular],
  ['solo', '#/solo', 'light', celular],
  ['maquina', '#/maquina', 'dark', celular],
  ['computador', '#/solo', 'dark', { width: 1180, height: 560 }],
]

const navegador = await chromium.launch()
for (const [nombre, ruta, colorScheme, viewport] of capturas) {
  const pagina = await navegador.newPage({ viewport, colorScheme, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  await pagina.goto(url)
  if (ruta) await pagina.evaluate((p) => Object.entries(p).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), partidas)
  await pagina.goto(url + ruta)
  await pagina.reload()
  await pagina.evaluate(() => document.fonts.ready)
  await pagina.waitForTimeout(400)
  await pagina.screenshot({ path: `../docs/${nombre}.png` })
}
await navegador.close()
await sitio.close()
