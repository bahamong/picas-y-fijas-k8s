import { expect, test, type Browser, type Page } from '@playwright/test'
import { enter, lines } from './helpers'

const NUMBER = { Ana: '8310', Beto: '4271' } as const
type Who = keyof typeof NUMBER

async function connect(browser: Browser, baseURL: string) {
  const open = async () => (await browser.newContext({ baseURL, locale: 'en-US', viewport: { width: 393, height: 760 } })).newPage()
  const [ana, beto] = [await open(), await open()]
  await ana.goto('#/live')
  await ana.getByLabel('Your name').fill('Ana')
  await enter(ana, NUMBER.Ana, 'Create game')
  const code = (await ana.locator('.room-code').textContent())!
  await beto.goto('#/live')
  await beto.getByLabel('Were you given a code?').fill(code.toLowerCase())
  await beto.getByRole('button', { name: 'Join' }).click()
  // The previous form also asks for the name: wait for the new one.
  await expect(beto.getByRole('heading', { name: 'You are invited to play' })).toBeVisible()
  await beto.getByLabel('Your name').fill('Beto')
  await enter(beto, NUMBER.Beto, 'Join')
  await expect(ana.getByRole('heading', { name: 'Against Beto' })).toBeVisible({ timeout: 20_000 })
  await expect(beto.getByRole('heading', { name: 'Against Ana' })).toBeVisible()
  const anaStarts = await myTurn(ana).isVisible()
  const [a, b, rivalOfA, rivalOfB] = anaStarts ? ([ana, beto, 'Beto', 'Ana'] as const) : ([beto, ana, 'Ana', 'Beto'] as const)
  return { a, b, rivalOfA: rivalOfA as Who, rivalOfB: rivalOfB as Who, code, open }
}
const myTurn = (p: Page) => p.getByText('Your turn', { exact: true })
const close = (...ps: Page[]) => Promise.all(ps.map((p) => p.context().close()))

test('whole live game, with a reload and a rematch', async ({ browser, baseURL }) => {
  const { a, b, rivalOfA, rivalOfB } = await connect(browser, baseURL!)
  await enter(a, '5698')
  await expect(myTurn(b)).toBeVisible()
  await expect(lines(b, `Guesses by ${rivalOfB}`)).toHaveCount(1)
  await expect(lines(a)).toHaveCount(1)

  await b.reload()
  await expect(myTurn(b)).toBeVisible({ timeout: 20_000 })
  await enter(b, '5698')
  await expect(myTurn(a)).toBeVisible({ timeout: 20_000 })
  await enter(a, NUMBER[rivalOfA])
  await expect(a.getByRole('heading', { name: 'You won!' })).toBeVisible()
  await expect(b.getByRole('heading', { name: `${rivalOfB} won` })).toBeVisible()
  await expect(a.getByText('Game checked')).toBeVisible()
  await expect(b.getByText('Game checked')).toBeVisible()

  await a.getByRole('button', { name: 'Ask for a rematch' }).click()
  await enter(a, '0123', 'Ready')
  await b.getByRole('button', { name: 'Accept the rematch' }).click()
  await enter(b, '9876', 'Ready')
  await expect(a.locator('.turn')).toBeVisible()
  await expect(b.locator('.turn')).toBeVisible()
  await close(a, b)
})

test('a third person cannot join, and giving up tells the rival', async ({ browser, baseURL }) => {
  const { a, b, code, open } = await connect(browser, baseURL!)
  const c = await open()
  await c.goto('#/live/' + code)
  await c.getByLabel('Your name').fill('Carla')
  await enter(c, '1234', 'Join')
  await expect(c.getByText('There are already two people in this game.')).toBeVisible({ timeout: 20_000 })
  await a.getByRole('button', { name: 'Give up' }).click()
  await a.getByRole('button', { name: /^Sure/ }).click()
  await expect(b.getByRole('heading', { name: 'You won!' })).toBeVisible()
  await close(a, b, c)
})
