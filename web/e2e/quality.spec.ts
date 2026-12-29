import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator } from '@playwright/test'
import { enter, fitsScreen, lines } from './helpers'

const SCREENS = ['', 'solo', 'daily', 'machine', 'pair', 'link', 'live', 'stats', 'how', 'settings']

for (const theme of ['light', 'dark'] as const)
  for (const locale of ['en-US', 'es-CO'])
    test.describe(() => {
      test.use({ locale })
      test(`accessible and without overflow, ${theme} theme, ${locale}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
        await page.setViewportSize({ width: 320, height: 640 })
        for (const s of SCREENS) {
          await page.goto('#/' + s)
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          await expect(page.locator('main')).not.toContainText(/Loading|Cargando/)
          if (s === 'solo') await enter(page, '1234', /^(Guess|Probar)$/)
          await fitsScreen(page)
          const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
          expect(r.violations.map((v) => `${s}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([])
        }
      })
    })

test('duels fit at any width', async ({ page }) => {
  for (const [width, size] of [[320, 4], [320, 5], [360, 4], [360, 5], [375, 5], [393, 5], [820, 4], [820, 5], [960, 5], [1280, 4], [1280, 5]] as const) {
    await page.setViewportSize({ width, height: 640 })
    await page.goto('')
    await page.evaluate((size) => {
      const n = '12345'.slice(0, size)
      const list = [{ n, bulls: 1, cows: size - 1 }, { n, bulls: 0, cows: 0 }]
      const duel = { size, secrets: ['13456'.slice(0, size), '67890'.slice(0, size)], guesses: [list, list], starts: 0, winner: null }
      localStorage.setItem('pyf3:pair', JSON.stringify({ names: ['Maximiliano José', 'Bernardita Luz'], size, duel }))
    }, size)
    await page.goto('#/pair')
    await page.reload()
    await expect(page.getByRole('listitem')).toHaveCount(4)
    await fitsScreen(page)
    const inside = await page.evaluate(() =>
      [...document.querySelectorAll('.column')].map((c) => {
        const { right } = c.getBoundingClientRect()
        return [...c.querySelectorAll('.score i, .cell')].every((e) => e.getBoundingClientRect().right <= right + 1)
      }),
    )
    expect(inside, `${width} px with ${size} digits`).toEqual([true, true])
  }
})

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: 'Play', exact: true }).click()
  await enter(page, '1234')
  await expect(lines(page)).toHaveCount(1)
  await page.goto('#/machine')
  await enter(page, '8135', 'Start')
  await expect(page.getByRole('button', { name: 'Cell 1: empty' })).toBeVisible()
  await page.goto('#/live')
  await page.getByLabel('Your name').fill('Ana')
  await enter(page, '8135', 'Create game')
  await expect(page.getByText(/It needs internet/)).toBeVisible()
})

test('damaged saved data does not break the game', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => {
    for (const k of ['solo:4', 'daily', 'machine', 'pair', 'challenges', 'stats', 'name', 'hints', 'size']) localStorage.setItem('pyf3:' + k, '{"broken":')
    localStorage.setItem('pyf3:challenges', '[{"id":3},null]')
    localStorage.setItem('pyf3:stats', '[null,{"mode":"x"}]')
    localStorage.setItem('pyf3:language', 'xx')
    localStorage.setItem('pyf3:theme', 'xx')
  })
  for (const s of SCREENS) {
    await page.goto('#/' + s)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Something went wrong')).toHaveCount(0)
  }
})

test('it can be played even if the browser does not allow saving', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blocked') } }))
  await page.goto('#/solo')
  await enter(page, '1234')
  await expect(lines(page)).toHaveCount(1)
  await page.goto('#/settings')
  await page.getByRole('radio', { name: 'Español' }).check()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await page.goto('#/stats')
  await expect(page.getByText('no deja guardar datos')).toBeVisible()
})

test('the theme can be changed and is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('')
  await page.getByRole('button', { name: /Chalkboard/ }).click()
  await page.reload()
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: /Notebook/ })).toBeVisible()
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('radio', { name: 'Chalkboard' })).toBeChecked()
  await page.getByRole('radio', { name: 'Automatic' }).check()
  await expect(root).not.toHaveAttribute('data-theme')
  await page.getByRole('radio', { name: 'Notebook' }).check()
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'light')
})

test('games and links from the first version still work', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('pyf3:solo:4')) return
    localStorage.setItem('pyf2:tema', 'oscuro')
    localStorage.setItem('pyf2:solo:4', JSON.stringify({ largo: 4, secreto: '8310', intentos: [{ n: '1234', fijas: 0, picas: 2 }], notas: '----------', rendido: false }))
  })
  await page.goto('#/solo')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(lines(page)).toHaveCount(1)
  await enter(page, '8310')
  await expect(page.getByRole('heading', { name: 'You got it!' })).toBeVisible()
  for (const [old, title] of [['dia', 'Number of the day'], ['maquina', 'Against the machine'], ['pareja', 'Two on this phone'], ['enlace', 'Challenge by link'], ['vivo', 'Live'], ['vivo/4KMTXR', 'You are invited to play'], ['marcas', 'My stats'], ['como', 'How to play']]) {
    await page.goto('#/' + old)
    await expect(page.getByRole('heading', { level: 1, name: title! })).toBeVisible()
  }
})

test.describe('with a cursor', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('anything clickable responds to hovering and clicking', async ({ page }) => {
    const style = (l: Locator) =>
      l.evaluate((e) => {
        const s = getComputedStyle(e.matches('input') ? e.nextElementSibling! : e, e.closest('.modes') ? '::before' : null)
        return { background: s.backgroundColor, box: s.boxShadow }
      })
    const check = async (name: string, l: Locator) => {
      await l.scrollIntoViewIfNeeded()
      await page.mouse.move(0, 0)
      await page.waitForTimeout(350)
      const still = await style(l)
      await l.hover()
      await page.waitForTimeout(350)
      const hovered = await style(l)
      expect(hovered.box, `${name}: box on hover`).not.toBe(still.box)
      await page.mouse.down()
      const pressed = await style(l)
      expect(pressed.background, `${name}: colour on click`).not.toBe(hovered.background)
      expect(pressed.background, `${name}: colour on click`).not.toBe(still.background)
      // Released outside so it is not activated.
      await page.mouse.move(0, 0)
      await page.mouse.up()
    }
    await page.goto('')
    await check('primary', page.getByRole('link', { name: 'Play', exact: true }))
    await check('link', page.getByRole('link', { name: 'How to play' }))
    await check('settings', page.getByRole('link', { name: 'Settings' }))
    await check('theme', page.getByRole('button', { name: /Chalkboard/ }))
    await check('game mode', page.getByRole('link', { name: /Against the machine/ }))
    await check('language', page.getByRole('button', { name: 'Español' }))
    await page.goto('#/settings')
    await check('language choice', page.getByRole('radio', { name: 'Español' }))
    await page.goto('#/solo')
    await check('key', page.getByRole('group', { name: 'Digits', exact: true }).getByRole('button', { name: /^7/ }))
    await check('button', page.getByRole('button', { name: 'Erase' }))
    await check('cell', page.getByRole('button', { name: /Cell 2/ }))
    await check('choice', page.getByRole('radio', { name: '5' }))
    await check('back', page.getByRole('link', { name: 'Back to home' }))

    // "Guess" with an incomplete number must not look available.
    const guess = page.getByRole('button', { name: 'Guess', exact: true })
    await page.mouse.move(0, 0)
    const still = await style(guess)
    await guess.hover({ force: true })
    await page.waitForTimeout(350)
    expect(await style(guess)).toEqual(still)
  })
})
