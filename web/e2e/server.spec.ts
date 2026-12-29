import { expect, test } from '@playwright/test'
import { enter, lines } from './helpers'

test('live game with the Python server, one player in each language', async ({ page: ana, browser, baseURL }) => {
  const failures: string[] = []
  ana.on('response', (r) => r.status() >= 400 && failures.push(`${r.status()} ${r.url()}`))
  const beto = await (await browser.newContext({ baseURL, locale: 'es-CO' })).newPage()
  await ana.goto('#/live')
  await ana.getByLabel('Your name').fill('Ana')
  await enter(ana, '8310', 'Create game')
  await expect(ana.getByText('Looking for the other person…')).toBeVisible()

  await beto.goto('#/live')
  await beto.getByRole('listitem').filter({ hasText: 'Ana' }).first().getByRole('button', { name: 'Jugar' }).click()
  await expect(beto.getByRole('heading', { name: 'Jugar contra Ana' })).toBeVisible()
  await beto.getByLabel('Tu nombre').fill('Beto')
  await enter(beto, '4271', 'Entrar')
  await expect(ana.getByRole('heading', { name: 'Against Beto' })).toBeVisible()
  await expect(beto.locator('.turn')).toBeVisible()

  const myTurn = /^(Your turn|Te toca)$/
  const anaStarts = await ana.getByText(myTurn).isVisible()
  const [a, b, rivalNumber] = anaStarts ? [ana, beto, '4271'] : [beto, ana, '8310']
  const guess = /^(Guess|Probar)$/
  await enter(a, '5698', guess)
  await expect(a.getByRole('region', { name: /^(Your guesses|Tus intentos)$/ }).getByRole('listitem')).toHaveCount(1)
  await expect(b.getByText(myTurn)).toBeVisible()
  await b.reload()
  await enter(b, '5698', guess)
  await expect(a.getByText(myTurn)).toBeVisible()
  await enter(a, rivalNumber, guess)
  await expect(a.getByRole('heading', { name: /^(You won!|¡Ganaste!)$/ })).toBeVisible()
  await expect(b.getByRole('heading', { name: anaStarts ? 'Ganó Ana' : 'Beto won' })).toBeVisible()
  await expect(lines(ana)).toHaveCount(anaStarts ? 2 : 1)
  expect(failures).toEqual([])
  await beto.context().close()
})

test('server errors arrive in the chosen language', async ({ page }) => {
  for (const [language, name, action, error] of [
    ['en', 'Your name', 'Create game', 'Names can only have letters and spaces.'],
    ['es', 'Tu nombre', 'Crear partida', 'El nombre solo puede tener letras y espacios.'],
  ] as const) {
    await page.goto('#/settings')
    await page.getByRole('radio', { name: language === 'en' ? 'English' : 'Español' }).check()
    await page.goto('#/live')
    await page.getByLabel(name).fill('Ana 3')
    await enter(page, '8310', action)
    await expect(page.getByText(error)).toBeVisible()
  }
})
