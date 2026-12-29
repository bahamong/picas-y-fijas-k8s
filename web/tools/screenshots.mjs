// Takes the README screenshots again: npm run build && npm run screenshots
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const site = await preview({ preview: { port: 4174, strictPort: true }, logLevel: 'error' })
const url = 'http://localhost:4174/'

const games = {
  'solo:4': {
    size: 4,
    secret: '8310',
    guesses: [
      { n: '1234', bulls: 0, cows: 2 },
      { n: '5678', bulls: 0, cows: 1 },
      { n: '3815', bulls: 1, cows: 2 },
    ],
    notes: '-oxoxx----',
    gaveUp: false,
  },
  machine: {
    level: 'medium',
    size: 4,
    notes: '----------',
    duel: {
      size: 4,
      secrets: ['8135', '4271'],
      starts: 0,
      winner: null,
      guesses: [
        [
          { n: '1234', bulls: 1, cows: 2 },
          { n: '5678', bulls: 1, cows: 0 },
        ],
        [
          { n: '0123', bulls: 1, cows: 1 },
          { n: '5137', bulls: 2, cows: 1 },
        ],
      ],
    },
  },
}

const phone = { width: 390, height: 760 }
const shots = [
  ['home', '', 'light', phone, 'en-US'],
  ['solo', '#/solo', 'light', phone, 'en-US'],
  ['machine', '#/machine', 'dark', phone, 'en-US'],
  ['spanish', '', 'dark', phone, 'es-CO'],
  ['desktop', '#/solo', 'dark', { width: 1180, height: 560 }, 'en-US'],
]

const browser = await chromium.launch()
for (const [name, route, colorScheme, viewport, locale] of shots) {
  const page = await browser.newPage({ viewport, colorScheme, locale, deviceScaleFactor: 2, reducedMotion: 'reduce' })
  await page.goto(url)
  if (route) await page.evaluate((g) => Object.entries(g).forEach(([k, v]) => localStorage.setItem('pyf3:' + k, JSON.stringify(v))), games)
  await page.goto(url + route)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `../docs/${name}.png` })
}
await browser.close()
await site.close()
