import { expect, test, type Page } from '@playwright/test'
import { en } from '../src/i18n/en'
import { es } from '../src/i18n/es'
import { enter, saved } from './helpers'

const LANGUAGES = {
  en: { mine: en, other: es, locale: 'en-US' },
  es: { mine: es, other: en, locale: 'es-CO' },
} as const

/** Every piece of fixed text of a language, including the fixed parts of the ones that take data. */
function pieces(x: unknown): string[] {
  if (typeof x === 'string') return x.split('**')
  if (typeof x === 'function') return [...String(x).matchAll(/[`'"}]([^`'"${}]{6,})(?=[`'"$])/g)].map((m) => m[1]!)
  return Object.values(x as object).flatMap(pieces)
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const only = (a: unknown, b: unknown) => {
  const others = pieces(b).map(clean).join('\n')
  return [...new Set(pieces(a).map(clean))].filter((s) => s.length > 3 && !others.includes(s))
}

/** Everything that is read or heard: text, labels and the tab title. The names of the languages are not translated. */
const everything = (p: Page) =>
  p.evaluate(() => {
    const copy = document.body.cloneNode(true) as HTMLElement
    copy.querySelectorAll('script, noscript, [lang]').forEach((e) => e.remove())
    const labels = [...copy.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'))
    const texts: string[] = []
    const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) texts.push(walk.currentNode.textContent!)
    return [document.title, ...labels, ...texts].map((s) => s!.replace(/\s+/g, ' ').trim()).filter(Boolean)
  })

for (const [language, { mine, other, locale }] of Object.entries(LANGUAGES)) {
  const foreign = only(other, mine)
  const check = async (p: Page, where: string) => {
    await expect(p.locator('html')).toHaveAttribute('lang', language)
    const seen = await everything(p)
    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const wrong = foreign.filter((f) => seen.some((s) => new RegExp(`(?<![\\p{L}])${escape(f)}(?![\\p{L}])`, 'u').test(s)))
    expect(wrong, `${where} in ${language}: ${seen.join(' / ')}`).toEqual([])
  }

  test.describe(language, () => {
    test.use({ locale })

    test(`every screen is entirely in the chosen language (${language})`, async ({ page }) => {
      const guess = mine.keypad.guess
      const giveUp = async () => {
        await page.getByRole('button', { name: mine.common.giveUp }).click()
        await check(page, 'confirm')
        await page.locator('.link.danger').click()
      }
      await page.goto('')
      await expect(page).toHaveTitle(mine.game)
      for (const s of ['', 'settings', 'how', 'stats', 'live', 'live/xx', 'live/4KMTXR', 'r/xx', 'challenge/xx']) {
        await page.goto('#/' + s)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.locator('main')).not.toContainText(mine.common.loading)
        await expect(page.locator('main')).not.toContainText(mine.live.preparing)
        await check(page, s || 'home')
      }

      await page.goto('#/solo')
      await page.getByRole('switch').check()
      await page.getByRole('button', { name: mine.keypad.crossOut }).click()
      await page.getByRole('button', { name: '7', exact: true }).click()
      await check(page, 'solo, marking')
      await page.getByRole('button', { name: mine.keypad.crossOut }).click()
      await page.keyboard.type('11')
      await check(page, 'solo, repeated digit')
      await page.keyboard.press('Backspace')
      await enter(page, '1234', guess)
      await page.keyboard.type('5678')
      await check(page, 'solo, playing')
      await giveUp()
      await check(page, 'solo, over')
      await page.goto('#/stats')
      await check(page, 'stats with games')

      await page.goto('#/daily')
      await enter(page, '1234', guess)
      await check(page, 'daily, playing')
      await giveUp()
      await check(page, 'daily, over')

      await page.goto('#/machine')
      for (const level of await page.getByRole('radio').all()) {
        await level.check()
        await check(page, 'machine, form')
      }
      await enter(page, '81350'.slice(0, 5), mine.machine.start)
      await expect(page.getByRole('button', { name: mine.entry.cell(1, null) })).toBeVisible()
      await enter(page, '12345', guess)
      await check(page, 'machine, playing')
      await giveUp()
      await check(page, 'machine, over')

      await page.goto('#/pair')
      await check(page, 'pair, names')
      await page.getByRole('button', { name: mine.pair.choose }).click()
      await check(page, 'pair, first number')
      await enter(page, '8135', mine.pair.save)
      await check(page, 'pair, pass')
      await page.getByRole('button', { name: mine.pair.iAm(mine.pair.player(2)) }).click()
      await enter(page, '4271', mine.pair.start)
      await enter(page, '0369', guess)
      await check(page, 'pair, playing')
      await page.getByRole('button', { name: mine.pair.end }).click()
      await check(page, 'pair, confirm')
      await page.locator('.link.danger').click()
      await check(page, 'pair, over')

      await page.goto('#/link')
      await enter(page, '8310', mine.link.create)
      await check(page, 'link, name missing')
      await page.getByLabel(mine.common.yourName).fill('Ana')
      await page.getByRole('button', { name: mine.link.create }).click()
      await expect(page.getByRole('heading', { name: mine.link.ready })).toBeVisible()
      await check(page, 'link, ready')
      const message = decodeURIComponent((await page.getByRole('link', { name: mine.common.whatsapp }).getAttribute('href'))!)
      expect(message).toContain(mine.link.invite('Ana', 4))
      // The same challenge, as if it had come back and been finished in each possible way.
      const [challenge] = await saved(page, 'challenges')
      const done = [{ n: '4271', bulls: 4, cows: 0 }]
      for (const [where, change] of Object.entries({
        play: { rival: 'Beto', theirNumber: '4271', theirCount: 2 },
        'play, they gave up': { rival: 'Beto', theirNumber: '4271', theirCount: 0 },
        won: { rival: 'Beto', theirNumber: '4271', theirCount: 2, guesses: done },
        tie: { rival: 'Beto', theirNumber: '4271', theirCount: 1, guesses: done },
        lost: { rival: 'Beto', theirNumber: '4271', theirCount: 2, gaveUp: true },
        return: { mine: false, rival: 'Beto', myNumber: null, theirNumber: '4271', guesses: done },
        wait: { mine: false, rival: 'Beto', theirNumber: '4271', guesses: done },
        'only the result': { mine: false, rival: 'Beto', myNumber: null, theirCount: 0 },
      })) {
        await page.evaluate((c) => localStorage.setItem('pyf3:challenges', JSON.stringify([c])), { ...challenge, ...change })
        await page.reload()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('Beto')
        await check(page, 'challenge, ' + where)
      }
      await page.goto('#/link')
      await check(page, 'link, with challenges')
      await page.goto('#/')
      await check(page, 'home, with progress')
    })

    test(`a live game is entirely in the chosen language (${language})`, async ({ page: ana, browser, baseURL }) => {
      const beto = await (await browser.newContext({ baseURL, locale })).newPage()
      await ana.goto('#/live')
      await ana.getByLabel(mine.common.yourName).fill('Ana')
      await enter(ana, '8310', mine.live.create)
      await expect(ana.locator('.room-code')).toBeVisible()
      await check(ana, 'live, invitation')
      await beto.goto('#/live/' + (await ana.locator('.room-code').textContent()))
      await beto.getByLabel(mine.common.yourName).fill('Beto')
      await enter(beto, '4271', mine.live.join)
      await expect(ana.locator('.turn')).toBeVisible({ timeout: 20_000 })
      await expect(beto.locator('.turn')).toBeVisible()
      await check(ana, 'live, playing')
      await check(beto, 'live, playing')
      await ana.getByRole('button', { name: mine.common.giveUp }).click()
      await ana.locator('.link.danger').click()
      await expect(beto.getByRole('heading', { name: mine.common.youWon })).toBeVisible()
      await expect(ana.getByRole('heading', { name: mine.common.won('Beto') })).toBeVisible()
      await expect(ana.getByText(mine.live.checked('Beto'))).toBeVisible()
      await check(ana, 'live, over')
      await check(beto, 'live, over')
      await ana.getByRole('button', { name: mine.live.askRematch }).click()
      await enter(ana, '0123', mine.live.ready)
      await expect(beto.getByText(mine.live.wantsRematch('Ana'))).toBeVisible()
      await check(ana, 'live, rematch asked')
      await check(beto, 'live, rematch offered')
      await beto.context().close()
    })
  })
}

test('the language chosen in settings applies at once and is remembered', async ({ page }) => {
  await page.goto('')
  await expect(page).toHaveTitle('Bulls and Cows')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
  await page.getByRole('radio', { name: 'Español' }).check()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Español' })).toBeFocused()
  await expect(page).toHaveTitle('Ajustes | Picas y fijas')
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', './manifest.es.webmanifest')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Bulls and Cows' })).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

for (const [locale, title] of [['es-MX', 'Picas y fijas'], ['fr-FR', 'Bulls and Cows']])
  test.describe(() => {
    test.use({ locale: locale!, javaScriptEnabled: true })
    test(`first visit with the browser in ${locale}, even before the app loads`, async ({ page }) => {
      await page.route('**/assets/*.js', (r) => r.abort())
      await page.goto('')
      await expect(page).toHaveTitle(title!)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('heading', { level: 1, name: title! })).toBeVisible()
      await expect(page.getByRole('link', { name: title === 'Picas y fijas' ? 'Jugar' : 'Play', exact: true })).toBeVisible()
    })
  })
