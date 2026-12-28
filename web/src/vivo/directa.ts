import { joinRoom, type Room } from '@trystero-p2p/nostr'
import type { Largo } from '../juego/numero'
import { guardar, leer } from '../datos/almacen'
import { esGuardado, Partida, type Sobre } from './partida'
import type { EstadoVivo, Sesion } from './tipos'

const RELEVOS = import.meta.env.VITE_RELEVOS?.split(',')
const APP = 'bahamong.github.io/picas-y-fijas'

/** Sesión entre dos navegadores conectados directamente (WebRTC). */
export async function abrirDirecta(
  sala: string,
  datos: { nombre: string; numero: string; largo: Largo } | null,
): Promise<Sesion | null> {
  const clave = 'vivo:' + sala
  const oyentes = new Set<() => void>()
  let cuarto: Room | null = null
  let mandar: ((s: Sobre, a: string) => void) | null = null
  let cerrada = false

  const enviar = (s: Sobre, a: string) => mandar?.(s, a)
  const previa = datos ? null : leer(clave, esGuardado)
  if (!datos && !previa) return null

  let estado: EstadoVivo
  const avisar = () => {
    guardar(clave, partida.guardado())
    estado = partida.estado()
    oyentes.forEach((f) => f())
  }
  const partida = previa ? Partida.retomar(previa, enviar, () => avisar()) : await Partida.crear(datos!, enviar, () => avisar())
  estado = partida.estado()
  guardar(clave, partida.guardado())

  const entrar = () => {
    cuarto = joinRoom(
      {
        appId: APP,
        password: sala,
        identity: 'none',
        ...(RELEVOS ? { relayConfig: { urls: RELEVOS, redundancy: RELEVOS.length } } : {}),
      },
      sala,
    )
    const accion = cuarto.makeAction<any>('ficha')
    mandar = (s, a) => void accion.send(s, { target: a }).catch(() => {})
    accion.onMessage((m, { peerId }) => partida.recibir(m, peerId))
    cuarto.onPeerJoin(({ peerId }) => partida.entra(peerId))
    cuarto.onPeerLeave(({ peerId }) => partida.sale(peerId))
  }

  const reentrar = async () => {
    const viejo = cuarto
    cuarto = null
    mandar = null
    await viejo?.leave().catch(() => {})
    if (!cerrada && !cuarto) entrar()
  }

  // El celular corta la conexión al cambiar de aplicación: al volver, se busca de nuevo al rival.
  let oculta = 0
  const alVer = () => {
    if (document.hidden) oculta = Date.now()
    else if (!partida.conectados.size && Date.now() - oculta > 4000) void reentrar()
  }
  const alVolverRed = () => void (partida.conectados.size || reentrar())
  document.addEventListener('visibilitychange', alVer)
  addEventListener('online', alVolverRed)
  entrar()

  return {
    get estado() {
      return estado
    },
    alCambiar(f) {
      oyentes.add(f)
      return () => void oyentes.delete(f)
    },
    jugar: (n) => partida.jugar(n),
    rendirse: () => partida.rendirse(),
    revancha: (n) => void partida.revancha(n),
    salir() {
      cerrada = true
      oyentes.clear()
      document.removeEventListener('visibilitychange', alVer)
      removeEventListener('online', alVolverRed)
      void cuarto?.leave().catch(() => {})
      cuarto = null
    },
  }
}
