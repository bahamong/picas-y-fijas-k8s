import { esNumero, type Intento } from '../juego/numero'
import { guardar, leer } from '../datos/almacen'
import type { EstadoVivo, Sesion } from './tipos'

/** Cliente de la API en Python. Solo se usa cuando la página la entrega ese servidor. */
export interface JuegoRemoto {
  id: number
  creador: string
  estado: 'por_iniciar' | 'en_juego' | 'terminado'
  jugadores: string[]
  turno: string | null
  ganador: string | null
  intentos: { jugador: string; numero: string; picas: number; fijas: number }[]
  numeros_secretos?: Record<string, string>
}

export interface Pase {
  id: number
  nombre: string
  numero: string
  ficha: string
}

export class ErrorServidor extends Error {
  constructor(
    mensaje: string,
    readonly codigo: number,
  ) {
    super(mensaje)
  }
}

async function llamar<T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(ruta, {
      method: metodo,
      headers: cuerpo ? { 'Content-Type': 'application/json' } : {},
      body: cuerpo ? JSON.stringify(cuerpo) : null,
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new ErrorServidor('No hay respuesta del servidor. Revisa tu conexión e intenta de nuevo.', 0)
  }
  const datos = await r.json().catch(() => null)
  if (!r.ok)
    throw new ErrorServidor(
      typeof datos?.detail === 'string' ? datos.detail : 'El servidor no pudo atender la petición. Intenta de nuevo.',
      r.status,
    )
  return datos as T
}

const nuevaFicha = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

export const pasePara = (id: number) =>
  leer(`servidor:${id}`, (x): x is Pase => {
    const p = x as Pase
    return !!p && p.id === id && esNumero(p.numero, 4) && typeof p.nombre === 'string' && typeof p.ficha === 'string'
  })

export async function abiertos(): Promise<{ id: number; creador: string }[]> {
  return (await llamar<{ juegos: { id: number; creador: string }[] }>('GET', 'juego?estado=por_iniciar')).juegos
}

export async function salud(): Promise<string> {
  return (await llamar<{ pod: string }>('GET', 'salud')).pod
}

async function anotarse(metodo: 'POST' | 'PUT', ruta: string, nombre: string, numero: string): Promise<Pase> {
  await llamar('POST', 'login', { nombre })
  const ficha = nuevaFicha()
  const { juego } = await llamar<{ juego: JuegoRemoto }>(metodo, ruta, { nombre, numero, ficha })
  const pase = { id: juego.id, nombre, numero, ficha }
  guardar(`servidor:${juego.id}`, pase)
  return pase
}

export const crear = (nombre: string, numero: string) => anotarse('POST', 'juego', nombre, numero)
export const unirse = (id: number, nombre: string, numero: string) => anotarse('PUT', `juego/${id}`, nombre, numero)

export function abrirServidor(pase: Pase): Sesion {
  const oyentes = new Set<() => void>()
  let reloj: ReturnType<typeof setTimeout> | undefined
  let cerrada = false
  let juego: JuegoRemoto | null = null
  let conectado = true
  let problema: EstadoVivo['problema'] = null
  let pendiente: string | null = null
  let estado = armar()

  function armar(): EstadoVivo {
    const de = (mio: boolean): Intento[] =>
      (juego?.intentos ?? [])
        .filter((i) => (i.jugador === pase.nombre) === mio)
        .map((i) => ({ n: i.numero, fijas: i.fijas, picas: i.picas }))
    const rival = juego?.jugadores.find((j) => j !== pase.nombre) ?? null
    const fin = juego?.estado === 'terminado'
    const mios = de(true)
    return {
      fase: fin ? 'terminada' : juego?.estado === 'en_juego' ? 'jugando' : 'esperando',
      conectado,
      rival,
      largo: 4,
      miNumero: pase.numero,
      mios: pendiente ? [...mios, { n: pendiente }] : mios,
      suyos: de(false),
      miTurno: !pendiente && juego?.turno === pase.nombre,
      gane: fin ? juego!.ganador === pase.nombre : null,
      porRendirse: fin && !juego!.intentos.some((i) => i.fijas === 4),
      numeroRival: (fin && rival && juego!.numeros_secretos?.[rival]) || null,
      honesto: null,
      rivalQuiereRevancha: false,
      problema,
    }
  }

  const avisar = () => {
    if (cerrada) return
    estado = armar()
    oyentes.forEach((f) => f())
  }

  async function mirar() {
    clearTimeout(reloj)
    if (cerrada || document.hidden) return
    try {
      juego = await llamar<JuegoRemoto>('GET', `juego/${pase.id}`)
      conectado = true
      problema = null
    } catch (e) {
      conectado = false
      if (e instanceof ErrorServidor && e.codigo === 404) {
        problema = 'no-existe'
        return avisar()
      }
    }
    avisar()
    // Solo se pregunta mientras se espera algo del rival.
    if (!cerrada && juego?.estado !== 'terminado') reloj = setTimeout(mirar, estado.miTurno && conectado ? 5000 : 1200)
  }

  async function accion(ruta: string, cuerpo: object) {
    try {
      juego = (await llamar<{ juego: JuegoRemoto }>('POST', `juego/${pase.id}/${ruta}`, { ...cuerpo, nombre: pase.nombre, ficha: pase.ficha })).juego
      conectado = true
    } catch (e) {
      conectado = !(e instanceof ErrorServidor && e.codigo === 0)
    }
    pendiente = null
    avisar()
    void mirar()
  }

  const alVer = () => void mirar()
  document.addEventListener('visibilitychange', alVer)
  void mirar()

  return {
    get estado() {
      return estado
    },
    alCambiar(f) {
      oyentes.add(f)
      return () => void oyentes.delete(f)
    },
    jugar(n) {
      if (!estado.miTurno) return
      pendiente = n
      avisar()
      void accion('jugar', { numero: n })
    },
    rendirse: () => void accion('rendirse', {}),
    revancha: null,
    salir() {
      cerrada = true
      clearTimeout(reloj)
      oyentes.clear()
      document.removeEventListener('visibilitychange', alVer)
    },
  }
}
