import { beforeEach, describe, expect, it, vi } from 'vitest'

class Falso {
  datos: Record<string, string> = {}
  getItem = (k: string) => this.datos[k] ?? null
  setItem = (k: string, v: string) => void (this.datos[k] = v)
  removeItem = (k: string) => void delete this.datos[k]
}

beforeEach(() => vi.resetModules())
const esNum = (x: unknown): x is number => typeof x === 'number'

describe('guardado', () => {
  it('descarta datos dañados y sigue', async () => {
    const f = new Falso()
    vi.stubGlobal('localStorage', f)
    const a = await import('../src/datos/almacen')
    f.datos['pyf2:x'] = '{roto'
    expect(a.leer('x', esNum)).toBeNull()
    expect(f.datos).not.toHaveProperty('pyf2:x')
    a.guardar('x', 5)
    expect(a.leer('x', esNum)).toBe(5)
  })
  it('sin permiso para guardar, usa la memoria y lo avisa', async () => {
    const no = () => {
      throw new Error('bloqueado')
    }
    vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: no })
    const a = await import('../src/datos/almacen')
    a.guardar('x', 7)
    expect(a.leer('x', esNum)).toBe(7)
    expect(a.guardaDeVerdad).toBe(false)
  })
  it('las marcas cuentan una sola vez el número del día y resumen bien', async () => {
    vi.stubGlobal('localStorage', new Falso())
    const { anotar, leerMarcas, resumir } = await import('../src/datos/marcas')
    const m = { modo: 'dia', largo: 4, i: 6, g: true, f: '2026-12-28' } as const
    anotar(m)
    anotar(m)
    expect(leerMarcas()).toHaveLength(1)
    const r = resumir([m, { ...m, i: 4 }, { ...m, i: 25 }, { ...m, i: 3, g: false }])
    expect(r).toMatchObject({ jugadas: 4, ganadas: 3, mejor: 4 })
    expect(r.promedio).toBeCloseTo(35 / 3)
    expect(r.reparto[9]).toBe(1)
  })
})
