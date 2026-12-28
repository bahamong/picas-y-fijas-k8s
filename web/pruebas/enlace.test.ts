import { describe, expect, it } from 'vitest'
import { codificar, comparar, descifrar, limpiarNombre, nuevoId, type Mensaje } from '../src/juego/enlace'
import { misIntentos, pasoDe, recibir, resultado, retoNuevo, type Reto } from '../src/datos/retos'
import { probar } from '../src/juego/numero'

const mensajes: Mensaje[] = [
  { tipo: 'reto', id: 'abc234', nombre: 'Ana', numero: '0123' },
  { tipo: 'reto', id: 'abc234', nombre: 'Ñandú | José 🎲', numero: '98765' },
  { tipo: 'vuelta', id: 'abc234', nombre: 'Beto', numero: '427', suyos: 0 },
  { tipo: 'final', id: 'abc234', nombre: 'Ana', suyos: 12, tuyos: 7 },
]

describe('enlaces', () => {
  it.each(mensajes)('ida y vuelta: $tipo de $nombre', (m) => {
    const c = codificar(m)
    expect(c).toMatch(/^[\w-]+$/)
    expect(descifrar(c)).toEqual(m)
  })
  it('no deja ver el número ni el nombre a simple vista', () => {
    for (let i = 0; i < 50; i++) {
      const plano = atob(codificar(mensajes[0]!).replace(/-/g, '+').replace(/_/g, '/'))
      expect(plano).not.toContain('0123')
      expect(plano).not.toContain('Ana')
    }
  })
  it('rechaza enlaces cortados, alterados o inventados', () => {
    const c = codificar(mensajes[0]!)
    for (let i = 1; i < c.length; i++) expect(descifrar(c.slice(0, i))).toBeNull()
    for (const malo of ['', '%%%', 'AAAA', 'x'.repeat(500), c + 'AAAA']) expect(descifrar(malo)).toBeNull()
    let pasaron = 0
    for (let i = 0; i < c.length; i++) if (descifrar(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1))) pasaron++
    expect(pasaron).toBeLessThanOrEqual(1)
  })
  it('limpia nombres raros', () => {
    expect(limpiarNombre('  Ana \n María\u202e ')).toBe('Ana María')
    expect([...limpiarNombre('🎲'.repeat(40))].length).toBe(16)
    expect(nuevoId()).toMatch(/^[a-z0-9]{6}$/)
  })
  it('compara resultados; rendirse pierde contra cualquiera', () => {
    expect([comparar(5, 6), comparar(6, 5), comparar(5, 5), comparar(0, 30), comparar(30, 0), comparar(0, 0)]).toEqual([-1, 1, 0, 1, -1, 0])
  })
})

describe('reto completo entre dos equipos', () => {
  it('ida, vuelta y resultado, aunque se abra dos veces el mismo enlace', () => {
    const id = 'abc234'
    let ana: Reto = retoNuevo(id, '8310')
    expect(pasoDe(ana)).toBe('enviar')

    let beto = recibir([], { tipo: 'reto', id, nombre: 'Ana', numero: '8310' })
    expect(pasoDe(beto)).toBe('jugar')
    beto = { ...beto, intentos: [probar('8310', '3815'), probar('8310', '8310')] }
    expect(recibir([beto], { tipo: 'reto', id, nombre: 'Ana', numero: '8310' })).toEqual(beto)
    expect(pasoDe(beto)).toBe('devolver')
    beto = { ...beto, miNumero: '4271' }
    expect(pasoDe(beto)).toBe('esperar')

    const vuelta: Mensaje = { tipo: 'vuelta', id, nombre: 'Beto', numero: '4271', suyos: misIntentos(beto) }
    ana = recibir([ana], vuelta)
    expect(pasoDe(ana)).toBe('jugar')
    ana = { ...ana, intentos: [probar('4271', '4271')] }
    expect(recibir([ana], vuelta)).toEqual(ana)
    expect(pasoDe(ana)).toBe('resultado')
    expect(resultado(ana)).toBe(-1)

    beto = recibir([beto], { tipo: 'final', id, nombre: 'Ana', suyos: 1, tuyos: 2 })
    expect(pasoDe(beto)).toBe('resultado')
    expect(resultado(beto)).toBe(1)
  })
  it('quien abre su propio reto sigue viéndolo como suyo', () => {
    const ana = retoNuevo('abc234', '8310')
    expect(recibir([ana], { tipo: 'reto', id: 'abc234', nombre: 'Ana', numero: '8310' })).toEqual(ana)
  })
})
