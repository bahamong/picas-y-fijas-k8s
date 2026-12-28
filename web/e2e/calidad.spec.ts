import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator } from '@playwright/test'
import { cabe, escribir, renglones } from './apoyo'

const PANTALLAS = ['', 'solo', 'dia', 'maquina', 'pareja', 'enlace', 'vivo', 'marcas', 'como']

for (const tema of ['light', 'dark'] as const)
  test(`accesible y sin desbordes, tema ${tema}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 640 })
    for (const p of PANTALLAS) {
      await page.goto('#/' + p)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.locator('main')).not.toContainText('Cargando')
      if (p === 'solo') await escribir(page, '1234')
      await cabe(page)
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      expect(r.violations.map((v) => `${p}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([])
    }
  })

test('los duelos caben en cualquier ancho', async ({ page }) => {
  for (const [ancho, largo] of [[320, 4], [320, 5], [360, 4], [360, 5], [375, 5], [393, 5], [820, 4], [820, 5], [960, 5], [1280, 4], [1280, 5]] as const) {
    await page.setViewportSize({ width: ancho, height: 640 })
    await page.goto('')
    await page.evaluate((largo) => {
      const n = '12345'.slice(0, largo)
      const lista = [{ n, fijas: 1, picas: largo - 1 }, { n, fijas: 0, picas: 0 }]
      const duelo = { largo, secretos: ['13456'.slice(0, largo), '67890'.slice(0, largo)], intentos: [lista, lista], empieza: 0, ganador: null }
      localStorage.setItem('pyf2:pareja', JSON.stringify({ nombres: ['Maximiliano José', 'Bernardita Luz'], largo, duelo }))
    }, largo)
    await page.goto('#/pareja')
    await page.reload()
    await expect(page.getByRole('listitem')).toHaveCount(4)
    await cabe(page)
    const fuera = await page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('.columna')].map((c) => c.getBoundingClientRect())
      const dentro = (c: DOMRect, i: number) => [...document.querySelectorAll('.columna')[i]!.querySelectorAll('.puntaje i, .casilla')].every((e) => e.getBoundingClientRect().right <= c.right + 1)
      return [dentro(a!, 0), dentro(b!, 1)]
    })
    expect(fuera, `${ancho} px con ${largo} cifras`).toEqual([true, true])
  }
})

test('funciona sin conexión después de la primera visita', async ({ page, context }) => {
  await page.goto('')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: 'Jugar', exact: true }).click()
  await escribir(page, '1234')
  await expect(renglones(page)).toHaveCount(1)
  await page.goto('#/maquina')
  await escribir(page, '8135', 'Empezar')
  await expect(page.getByRole('button', { name: 'Casilla 1: vacía' })).toBeVisible()
  await page.goto('#/vivo')
  await page.getByLabel('Tu nombre').fill('Ana')
  await escribir(page, '8135', 'Crear partida')
  await expect(page.getByText(/Necesita internet/)).toBeVisible()
})

test('datos guardados dañados no rompen el juego', async ({ page }) => {
  await page.goto('')
  await page.evaluate(() => {
    for (const k of ['solo:4', 'dia', 'maquina', 'pareja', 'retos', 'marcas', 'nombre', 'ayudas', 'largo']) localStorage.setItem('pyf2:' + k, '{"roto":')
    localStorage.setItem('pyf2:retos', '[{"id":3},null]')
    localStorage.setItem('pyf2:marcas', '[null,{"modo":"x"}]')
  })
  for (const p of PANTALLAS) {
    await page.goto('#/' + p)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByText('Algo falló')).toHaveCount(0)
  }
})

test('se puede jugar aunque el navegador no deje guardar', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('bloqueado') } }))
  await page.goto('#/solo')
  await escribir(page, '1234')
  await expect(renglones(page)).toHaveCount(1)
  await page.goto('#/marcas')
  await expect(page.getByText('no deja guardar datos')).toBeVisible()
})

test('el tema se puede cambiar y se recuerda', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: /Tablero/ }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro')
  await expect(page.getByRole('button', { name: /Cuaderno/ })).toBeVisible()
})

test.describe('con cursor', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('lo que se puede tocar responde al cursor y al clic', async ({ page }) => {
    const estilo = (l: Locator) =>
      l.evaluate((e) => {
        const s = getComputedStyle(e.matches('input') ? e.nextElementSibling! : e, e.closest('.modos') ? '::before' : null)
        return { fondo: s.backgroundColor, recuadro: s.boxShadow }
      })
    const revisar = async (nombre: string, l: Locator) => {
      await page.mouse.move(0, 0)
      await page.waitForTimeout(350)
      const quieto = await estilo(l)
      await l.hover()
      await page.waitForTimeout(350)
      const encima = await estilo(l)
      expect(encima.recuadro, `${nombre}: recuadro al pasar el cursor`).not.toBe(quieto.recuadro)
      await page.mouse.down()
      const oprimido = await estilo(l)
      expect(oprimido.fondo, `${nombre}: color al hacer clic`).not.toBe(encima.fondo)
      expect(oprimido.fondo, `${nombre}: color al hacer clic`).not.toBe(quieto.fondo)
      // Se suelta fuera para no activarlo.
      await page.mouse.move(0, 0)
      await page.mouse.up()
    }
    await page.goto('')
    await revisar('principal', page.getByRole('link', { name: 'Jugar', exact: true }))
    await revisar('enlace', page.getByRole('link', { name: 'Cómo se juega' }))
    await revisar('tema', page.getByRole('button', { name: /Tablero/ }))
    await revisar('modo de juego', page.getByRole('link', { name: /Contra la máquina/ }))
    await page.goto('#/solo')
    await revisar('tecla', page.getByRole('group', { name: 'Cifras', exact: true }).getByRole('button', { name: /^7/ }))
    await revisar('botón', page.getByRole('button', { name: 'Borrar' }))
    await revisar('casilla', page.getByRole('button', { name: /Casilla 2/ }))
    await revisar('opción', page.getByRole('radio', { name: '5' }))
    await revisar('volver', page.getByRole('link', { name: 'Volver al inicio' }))

    // «Probar» sin completar el número no debe parecer disponible.
    const probar = page.getByRole('button', { name: 'Probar' })
    await page.mouse.move(0, 0)
    const quieto = await estilo(probar)
    await probar.hover({ force: true })
    await page.waitForTimeout(350)
    expect(await estilo(probar)).toEqual(quieto)
  })
})
