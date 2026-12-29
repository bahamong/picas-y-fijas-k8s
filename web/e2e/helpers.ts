import { expect, type Page } from '@playwright/test'

export const saved = (p: Page, key: string) => p.evaluate((k) => JSON.parse(localStorage.getItem('pyf3:' + k) ?? 'null'), key)

/** Types a number on the keypad, in whatever language it is, and presses the main button. */
export async function enter(p: Page, n: string, action: string | RegExp = 'Guess') {
  const keys = p.getByRole('group', { name: /^(Digits|Cifras)$/ })
  for (const c of n) await keys.getByRole('button', { name: new RegExp('^' + c) }).click()
  await p.getByRole('button', { name: action, exact: true }).click()
}

export const lines = (p: Page, title = 'Your guesses') => p.getByRole('region', { name: title }).getByRole('listitem')

/** A valid number other than the one to avoid. */
export const otherThan = (n: string) => (n === '1234' ? '5678' : '1234')

/** Fails if anything sticks out sideways. */
export async function fitsScreen(p: Page) {
  const extra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra).toBeLessThanOrEqual(0)
}
