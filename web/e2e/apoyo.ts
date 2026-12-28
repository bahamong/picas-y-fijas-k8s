import { expect, type Page } from '@playwright/test'

export const guardado = (p: Page, clave: string) => p.evaluate((k) => JSON.parse(localStorage.getItem('pyf2:' + k) ?? 'null'), clave)

export async function escribir(p: Page, n: string, accion: string | RegExp = 'Probar') {
  const teclas = p.getByRole('group', { name: 'Cifras', exact: true })
  for (const c of n) await teclas.getByRole('button', { name: new RegExp('^' + c) }).click()
  await p.getByRole('button', { name: accion }).click()
}

export const renglones = (p: Page, titulo = 'Tus intentos') => p.getByRole('region', { name: titulo }).getByRole('listitem')

/** Un número válido distinto del que se quiere evitar. */
export const distintoDe = (n: string) => (n === '1234' ? '5678' : '1234')

/** Falla si algo se sale de la pantalla hacia los lados. */
export async function cabe(p: Page) {
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}
