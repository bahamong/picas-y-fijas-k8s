import { describe, expect, it } from 'vitest'
import { esGuardado, Partida, type Ficha, type Sobre } from '../src/vivo/partida'
import { leerSala, nuevaSala } from '../src/vivo/sala'

/** Dos equipos unidos por un cable que se puede cortar. Los mensajes pasan por JSON, como en la red. */
async function mesa(numeros = ['8310', '4271']) {
  const cola: [number, string][] = []
  const j: Partida[] = []
  let cable = false
  const enviarDe = (de: number) => (s: Sobre) => void (cable && cola.push([1 - de, JSON.stringify(s)]))
  for (const i of [0, 1]) j.push(await Partida.crear({ nombre: ['Ana', 'Beto'][i]!, numero: numeros[i]!, largo: 4 }, enviarDe(i), () => {}))
  const correr = async () => {
    let n = 0
    while (cola.length) {
      if (++n > 200) throw new Error('Los mensajes no paran de ir y venir')
      const [a, t] = cola.shift()!
      j[a]!.recibir(JSON.parse(t), 'e' + (1 - a))
    }
    await new Promise((r) => setTimeout(r, 15))
    if (cola.length) await correr()
  }
  const conectar = async () => {
    cable = true
    j[0]!.entra('e1')
    j[1]!.entra('e0')
    await correr()
  }
  const cortar = () => {
    cable = false
    cola.length = 0
    j[0]!.sale('e1')
    j[1]!.sale('e0')
  }
  const recargar = (i: number) => {
    const g = JSON.parse(JSON.stringify(j[i]!.guardado()))
    expect(esGuardado(g)).toBe(true)
    j[i] = Partida.retomar(g, enviarDe(i), () => {})
  }
  const quien = () => (j[0]!.estado().miTurno ? 0 : 1)
  return { j, correr, conectar, cortar, recargar, quien, numeros }
}

describe('partida en vivo', () => {
  it('se juega completa y se comprueba al final', async () => {
    const m = await mesa()
    expect(m.j[0]!.estado().fase).toBe('esperando')
    await m.conectar()
    expect(m.j.map((x) => x.estado().fase)).toEqual(['jugando', 'jugando'])
    expect(m.j[0]!.estado().miTurno).not.toBe(m.j[1]!.estado().miTurno)
    const a = m.quien()
    m.j[a]!.jugar('5698')
    await m.correr()
    expect(m.j[a]!.estado().mios[0]!.fijas).toBeDefined()
    expect(m.quien()).toBe(1 - a)
    m.j[1 - a]!.jugar(m.numeros[a]!)
    await m.correr()
    const [g, p] = [m.j[1 - a]!.estado(), m.j[a]!.estado()]
    expect([g.gane, p.gane]).toEqual([true, false])
    expect(g.numeroRival).toBe(m.numeros[a])
    expect(p.numeroRival).toBe(m.numeros[1 - a])
    expect([g.honesto, p.honesto]).toEqual([true, true])
  })

  it('no filtra el número antes de terminar', async () => {
    const vistos: string[] = []
    const p = await Partida.crear({ nombre: 'Ana', numero: '8310', largo: 4 }, (s) => vistos.push(JSON.stringify(s)), () => {})
    p.entra('x')
    expect(vistos).toHaveLength(1)
    expect(JSON.parse(vistos[0]!)).not.toHaveProperty('numero')
    expect(JSON.parse(vistos[0]!)).not.toHaveProperty('sal')
  })

  it('sigue igual después de un corte y de recargar a mitad de un turno', async () => {
    const m = await mesa()
    await m.conectar()
    const a = m.quien()
    m.j[a]!.jugar('5698')
    m.cortar()
    expect(m.j[a]!.estado().mios).toEqual([{ n: '5698' }])
    m.recargar(a)
    m.recargar(1 - a)
    await m.conectar()
    expect(m.j[a]!.estado().mios[0]!.fijas).toBeDefined()
    expect(m.j[1 - a]!.estado().suyos).toHaveLength(1)
    expect(m.quien()).toBe(1 - a)
  })

  it('ignora jugadas fuera de turno, cambios de lo ya jugado y a una tercera persona', async () => {
    const m = await mesa()
    await m.conectar()
    const a = m.quien()
    const b = 1 - a
    const ficha = m.j[b]!.guardado().mia as Ficha
    m.j[a]!.recibir({ ...ficha, intentos: ['1234', '5678'] }, 'e' + b)
    expect(m.j[a]!.estado().suyos).toHaveLength(0)
    m.j[a]!.recibir({ ...ficha, yo: 'otra', intentos: [] }, 'e9')
    expect(m.j[a]!.estado().rival).toBe(['Ana', 'Beto'][b])
    for (const basura of [null, 3, 'x', {}, { v: 1 }, { ...ficha, intentos: 'abc' }, { ...ficha, respuestas: [[9, 9]] }]) m.j[a]!.recibir(basura, 'e' + b)
    expect(m.j[a]!.estado().fase).toBe('jugando')
  })

  it('descubre a quien responde mal o cambia su número', async () => {
    const m = await mesa()
    await m.conectar()
    const a = m.quien()
    const b = 1 - a
    m.j[a]!.jugar('5698')
    const { mia, sal } = m.j[b]!.guardado()
    m.j[a]!.recibir({ ...mia, respuestas: [[0, 0]], rendido: true, numero: m.numeros[b], sal }, 'e' + b)
    await new Promise((r) => setTimeout(r, 20))
    const honesta = m.numeros[b]!.split('').every((c) => !'5698'.includes(c))
    expect(m.j[a]!.estado().honesto).toBe(honesta)
    const n = await mesa()
    await n.conectar()
    const otra = n.j[1]!.guardado()
    n.j[0]!.recibir({ ...otra.mia, rendido: true, numero: '5678', sal: otra.sal }, 'e1')
    await new Promise((r) => setTimeout(r, 20))
    expect(n.j[0]!.estado().honesto).toBe(false)
  })

  it('permite revancha, incluso si la conexión se cayó justo al ganar', async () => {
    const m = await mesa()
    await m.conectar()
    const a = m.quien()
    m.j[a]!.jugar(m.numeros[1 - a]!)
    await m.correr()
    expect(m.j[a]!.estado().gane).toBe(true)
    await m.j[a]!.revancha('0123')
    await m.correr()
    expect(m.j[1 - a]!.estado().rivalQuiereRevancha).toBe(true)
    expect(m.j[1 - a]!.estado().fase).toBe('terminada')
    await m.j[1 - a]!.revancha('9876')
    await m.correr()
    expect(m.j.map((x) => x.estado().fase)).toEqual(['jugando', 'jugando'])
    expect(m.j[0]!.estado().suyos).toHaveLength(0)

    const n = await mesa()
    await n.conectar()
    const b = n.quien()
    n.j[b]!.rendirse()
    // El rival no alcanza a enterarse; quien se rindió ya escogió número nuevo.
    n.cortar()
    await n.j[b]!.revancha('0123')
    await n.conectar()
    expect(n.j[1 - b]!.estado().gane).toBe(true)
    expect(n.j[1 - b]!.estado().rivalQuiereRevancha).toBe(true)
    await n.j[1 - b]!.revancha('4567')
    await n.correr()
    expect(n.j.map((x) => x.estado().fase)).toEqual(['jugando', 'jugando'])
  })
})

describe('códigos de sala', () => {
  it('se leen aunque los escriban con espacios o minúsculas', () => {
    const s = nuevaSala(5)
    expect(leerSala(` ${s.toLowerCase().slice(0, 3)} ${s.slice(3)}`)).toEqual({ sala: s, largo: 5 })
    for (const malo of ['', '4ABC', '9ABCDE', 'ABCDEF', '4ABCDEF']) expect(leerSala(malo)).toBeNull()
  })
})
