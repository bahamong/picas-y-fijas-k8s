import { describe, expect, it } from 'vitest'
import { calificar, cuadra, enPalabras, esNumero, numeroAlAzar, posibles, probar, repaso, todos, type Intento, type Largo } from '../src/juego/numero'
import { pensar, type Nivel } from '../src/juego/maquina'
import { esDuelo, jugar, nuevoDuelo, rendirse, turno } from '../src/juego/duelo'
import { fechaDe, numeroDelDia, ordinal, racha, textoParaCompartir } from '../src/juego/dia'

/** Azar repetible, para que una prueba dé siempre lo mismo. */
export function dado(semilla: number) {
  let s = semilla
  return (max: number) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff
    return Math.floor((s / 0x80000000) * max)
  }
}

describe('calificar', () => {
  it.each([
    ['8310', '3815', 1, 2],
    ['8310', '2679', 0, 0],
    ['8310', '8310', 4, 0],
    ['8310', '0138', 0, 4],
    ['4271', '1234', 1, 2],
    ['0123', '0132', 2, 2],
    ['123', '132', 1, 2],
    ['01234', '43210', 1, 4],
  ])('%s contra %s: %i fijas y %i picas', (secreto, n, fijas, picas) => {
    expect(calificar(secreto, n)).toEqual({ fijas, picas })
  })

  it('coincide con una versión ingenua en miles de casos', () => {
    const d = dado(7)
    for (let k = 0; k < 5000; k++) {
      const largo = (3 + d(3)) as Largo
      const a = numeroAlAzar(largo, d)
      const b = numeroAlAzar(largo, d)
      const fijas = [...a].filter((c, i) => c === b[i]).length
      const comunes = [...a].filter((c) => b.includes(c)).length
      expect(calificar(a, b)).toEqual({ fijas, picas: comunes - fijas })
    }
  })
})

describe('números', () => {
  it('valida largo, cifras y repetidas', () => {
    expect(esNumero('0123')).toBe(true)
    for (const malo of ['', '12', '1123', '12a4', '123456', ' 1234', '١٢٣٤', 1234, null]) expect(esNumero(malo)).toBe(false)
    expect(esNumero('123', 4)).toBe(false)
  })
  it('hay 720, 5.040 y 30.240 posibles', () => {
    expect([todos(3).length, todos(4).length, todos(5).length]).toEqual([720, 5040, 30240])
    expect(new Set(todos(4)).size).toBe(5040)
  })
  it('el azar da números válidos y repartidos', () => {
    const vistos = new Set<string>()
    for (let i = 0; i < 500; i++) {
      const n = numeroAlAzar(4)
      expect(esNumero(n, 4)).toBe(true)
      vistos.add(n[0]!)
    }
    expect(vistos.size).toBe(10)
  })
  it('las pistas reducen los posibles y nunca descartan el secreto', () => {
    const secreto = '8310'
    const intentos = ['1234', '5678', '3815'].map((n) => probar(secreto, n))
    const cuenta = repaso(4, intentos)
    expect(cuenta).toEqual([...cuenta].sort((a, b) => b - a))
    expect(posibles(4, intentos)).toContain(secreto)
    expect(posibles(4, intentos).length).toBe(cuenta.at(-1))
    expect(cuadra(secreto, intentos)).toBe(true)
  })
  it('dice el resultado con singular y plural', () => {
    expect(enPalabras({ fijas: 1, picas: 2 })).toBe('1 fija y 2 picas')
    expect(enPalabras({ fijas: 2, picas: 0 })).toBe('2 fijas')
    expect(enPalabras({ fijas: 0, picas: 1 })).toBe('1 pica')
    expect(enPalabras({ fijas: 0, picas: 0 })).toBe('ni picas ni fijas')
  })
})

describe('máquina', () => {
  const partida = (nivel: Nivel, largo: Largo, semilla: number) => {
    const d = dado(semilla)
    const secreto = numeroAlAzar(largo, d)
    const pistas: Intento[] = []
    while (pistas.at(-1)?.fijas !== largo && pistas.length < 200) pistas.push(probar(secreto, pensar(largo, pistas, nivel, d)))
    return pistas.length
  }
  const promedio = (nivel: Nivel, veces: number) => Array.from({ length: veces }, (_, i) => partida(nivel, 4, i * 97 + 1)).reduce((a, b) => a + b) / veces

  it('cada nivel es más fuerte que el anterior', { timeout: 60_000 }, () => {
    const [facil, media, dificil] = [promedio('facil', 60), promedio('media', 60), promedio('dificil', 60)]
    console.info(`Promedio de intentos: fácil ${facil.toFixed(1)}, media ${media.toFixed(1)}, difícil ${dificil.toFixed(1)}`)
    expect(dificil).toBeLessThan(6)
    expect(media).toBeGreaterThan(dificil + 0.3)
    expect(facil).toBeGreaterThan(media + 1)
    expect(facil).toBeLessThan(40)
  })
  it('la difícil siempre acaba con 3 y 5 cifras', () => {
    for (let i = 1; i < 6; i++) {
      expect(partida('dificil', 3, i)).toBeLessThan(12)
      expect(partida('dificil', 5, i)).toBeLessThan(12)
    }
  })
})

describe('duelo', () => {
  it('alterna turnos y termina con las cuatro fijas', () => {
    let d = nuevoDuelo(4, ['8135', '4271'], 1)
    expect(turno(d)).toBe(1)
    expect(jugar(d, 0, '1234')).toBe(d)
    expect(jugar(d, 1, '1123')).toBe(d)
    d = jugar(d, 1, '1234')
    expect(d.intentos[1]).toEqual([{ n: '1234', fijas: 1, picas: 1 }])
    expect(turno(d)).toBe(0)
    d = jugar(d, 0, '4271')
    expect(d.ganador).toBe(0)
    expect(turno(d)).toBeNull()
    expect(jugar(d, 1, '8135')).toBe(d)
    expect(esDuelo(JSON.parse(JSON.stringify(d)))).toBe(true)
  })
  it('rendirse le da la partida al otro', () => {
    expect(rendirse(nuevoDuelo(4, ['8135', '4271'], 0), 0).ganador).toBe(1)
  })
  it('rechaza partidas guardadas que están dañadas', () => {
    const d = nuevoDuelo(4, ['8135', '4271'], 0)
    for (const malo of [null, {}, { ...d, secretos: ['1', '2'] }, { ...d, intentos: [[], [{ n: '1234', fijas: 0, picas: 0 }, { n: '1235', fijas: 0, picas: 0 }]] }, { ...d, empieza: 5 }])
      expect(esDuelo(malo)).toBe(false)
  })
})

describe('número del día', () => {
  it('no cambia nunca para una fecha ya publicada', () => {
    expect(['2026-12-28', '2026-12-29', '2027-01-01'].map(numeroDelDia)).toMatchInlineSnapshot(`
      [
        "1652",
        "6892",
        "0256",
      ]
    `)
  })
  it('es válido y variado durante diez años', () => {
    const vistos = new Set<string>()
    for (let i = 0; i < 3650; i++) {
      const n = numeroDelDia(new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10))
      expect(esNumero(n, 4)).toBe(true)
      vistos.add(n)
    }
    expect(vistos.size).toBeGreaterThan(2400)
  })
  it('cuenta los días y las rachas', () => {
    expect(ordinal('2026-12-28')).toBe(1)
    expect(ordinal('2027-01-01')).toBe(5)
    expect(fechaDe(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
    const s = new Set(['2026-12-29', '2026-12-30', '2026-12-31'])
    expect(racha(s, '2027-01-01')).toBe(3)
    expect(racha(new Set([...s, '2027-01-01']), '2027-01-01')).toBe(4)
    expect(racha(s, '2027-01-02')).toBe(0)
  })
  it('comparte sin revelar los números', () => {
    const t = textoParaCompartir('Picas y fijas N.º 1: 2 intentos', [probar('8310', '3815'), probar('8310', '8310')], 'https://x')
    expect(t).toBe('Picas y fijas N.º 1: 2 intentos\n🟡⚪⚪\n🟡🟡🟡🟡\nhttps://x')
  })
})
