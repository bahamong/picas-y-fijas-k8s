import { expect, test } from '@playwright/test'
import { escribir, renglones } from './apoyo'

test('partida en vivo con el servidor en Python', async ({ page: ana, browser, baseURL }) => {
  const fallos: string[] = []
  ana.on('response', (r) => r.status() >= 400 && fallos.push(`${r.status()} ${r.url()}`))
  const beto = await (await browser.newContext({ baseURL })).newPage()
  await ana.goto('#/vivo')
  await ana.getByLabel('Tu nombre').fill('Ana')
  await escribir(ana, '8310', 'Crear partida')
  await expect(ana.getByText('Buscando a la otra persona…')).toBeVisible()

  await beto.goto('#/vivo')
  await beto.getByRole('listitem').filter({ hasText: 'Ana' }).first().getByRole('button', { name: 'Jugar' }).click()
  await expect(beto.getByRole('heading', { name: 'Jugar contra Ana' })).toBeVisible()
  await beto.getByLabel('Tu nombre').fill('Beto')
  await escribir(beto, '4271', 'Entrar')
  await expect(ana.getByRole('heading', { name: 'Contra Beto' })).toBeVisible()
  await expect(beto.locator('.turno')).toBeVisible()

  const deAna = await ana.getByText('Te toca', { exact: true }).isVisible()
  const [a, b, suyo] = deAna ? [ana, beto, '4271'] : [beto, ana, '8310']
  await escribir(a, '5698')
  await expect(renglones(a)).toHaveCount(1)
  await expect(b.getByText('Te toca', { exact: true })).toBeVisible()
  await b.reload()
  await escribir(b, '5698')
  await expect(a.getByText('Te toca', { exact: true })).toBeVisible()
  await escribir(a, suyo)
  await expect(a.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible()
  await expect(b.getByRole('heading', { name: /^Ganó/ })).toBeVisible()
  expect(fallos).toEqual([])
  await beto.context().close()
})
