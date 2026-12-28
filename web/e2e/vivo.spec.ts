import { expect, test, type Browser, type Page } from '@playwright/test'
import { escribir, renglones } from './apoyo'

const NUMERO = { Ana: '8310', Beto: '4271' } as const
type Quien = keyof typeof NUMERO

async function conectar(browser: Browser, baseURL: string) {
  const nueva = async () => (await browser.newContext({ baseURL, viewport: { width: 393, height: 760 } })).newPage()
  const [ana, beto] = [await nueva(), await nueva()]
  await ana.goto('#/vivo')
  await ana.getByLabel('Tu nombre').fill('Ana')
  await escribir(ana, NUMERO.Ana, 'Crear partida')
  const codigo = (await ana.locator('.codigo-sala').textContent())!
  await beto.goto('#/vivo')
  await beto.getByLabel('¿Te dieron un código?').fill(codigo.toLowerCase())
  await beto.getByRole('button', { name: 'Entrar' }).click()
  // El formulario anterior también pide el nombre: hay que esperar el nuevo.
  await expect(beto.getByRole('heading', { name: 'Te invitaron a jugar' })).toBeVisible()
  await beto.getByLabel('Tu nombre').fill('Beto')
  await escribir(beto, NUMERO.Beto, 'Entrar')
  await expect(ana.getByRole('heading', { name: 'Contra Beto' })).toBeVisible({ timeout: 20_000 })
  await expect(beto.getByRole('heading', { name: 'Contra Ana' })).toBeVisible()
  const deAna = await ana.getByText('Te toca', { exact: true }).isVisible()
  const [a, b, rivalDeA, rivalDeB] = deAna ? ([ana, beto, 'Beto', 'Ana'] as const) : ([beto, ana, 'Ana', 'Beto'] as const)
  return { a, b, rivalDeA: rivalDeA as Quien, rivalDeB: rivalDeB as Quien, codigo, nueva }
}
const cerrar = (...ps: Page[]) => Promise.all(ps.map((p) => p.context().close()))

test('partida en vivo completa, con recarga y revancha', async ({ browser, baseURL }) => {
  const { a, b, rivalDeA, rivalDeB } = await conectar(browser, baseURL!)
  await escribir(a, '5698')
  await expect(b.getByText('Te toca', { exact: true })).toBeVisible()
  await expect(renglones(b, `Intentos de ${rivalDeB}`)).toHaveCount(1)
  await expect(renglones(a)).toHaveCount(1)

  await b.reload()
  await expect(b.getByText('Te toca', { exact: true })).toBeVisible({ timeout: 20_000 })
  await escribir(b, '5698')
  await expect(a.getByText('Te toca', { exact: true })).toBeVisible({ timeout: 20_000 })
  await escribir(a, NUMERO[rivalDeA])
  await expect(a.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible()
  await expect(b.getByRole('heading', { name: `Ganó ${rivalDeB}` })).toBeVisible()
  await expect(a.getByText('Partida comprobada')).toBeVisible()
  await expect(b.getByText('Partida comprobada')).toBeVisible()

  await a.getByRole('button', { name: 'Pedir revancha' }).click()
  await escribir(a, '0123', 'Listo')
  await b.getByRole('button', { name: 'Aceptar la revancha' }).click()
  await escribir(b, '9876', 'Listo')
  await expect(a.locator('.turno')).toBeVisible()
  await expect(b.locator('.turno')).toBeVisible()
  await cerrar(a, b)
})

test('una tercera persona no puede entrar, y rendirse avisa al rival', async ({ browser, baseURL }) => {
  const { a, b, codigo, nueva } = await conectar(browser, baseURL!)
  const c = await nueva()
  await c.goto('#/vivo/' + codigo)
  await c.getByLabel('Tu nombre').fill('Carla')
  await escribir(c, '1234', 'Entrar')
  await expect(c.getByText('En esta partida ya hay dos personas.')).toBeVisible({ timeout: 20_000 })
  await a.getByRole('button', { name: 'Rendirme' }).click()
  await a.getByRole('button', { name: /¿Seguro/ }).click()
  await expect(b.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible()
  await cerrar(a, b, c)
})
