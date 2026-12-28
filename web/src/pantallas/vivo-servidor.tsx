import { useEffect, useMemo, useState } from 'preact/hooks'
import { Encabezado, Escoger } from '../piezas/comunes'
import { ir } from '../rutas'
import { abiertos, abrirServidor, crear, pasePara, salud, unirse } from '../vivo/servidor'
import { Partida } from './vivo'

const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'Algo falló. Intenta de nuevo.')

/** Partidas en vivo cuando la página la entrega el servidor en Python. */
export function VivoServidor() {
  const [lista, setLista] = useState<{ id: number; creador: string }[] | null>(null)
  const [pod, setPod] = useState('')
  const [elegida, setElegida] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>
    let fuera = false
    const mirar = async () => {
      clearTimeout(reloj)
      if (document.hidden) return
      try {
        const l = await abiertos()
        if (fuera) return
        setLista(l)
      } catch (e) {
        if (!fuera) setError(mensaje(e))
      }
      if (!fuera) reloj = setTimeout(mirar, 3000)
    }
    void mirar()
    void salud().then(setPod, () => {})
    document.addEventListener('visibilitychange', mirar)
    return () => {
      fuera = true
      clearTimeout(reloj)
      document.removeEventListener('visibilitychange', mirar)
    }
  }, [])

  const rival = lista?.find((j) => j.id === elegida)?.creador
  return (
    <main class="pagina">
      <Encabezado titulo="En vivo" />
      <h2>Partidas abiertas</h2>
      {lista?.length ? (
        <ul class="abiertas">
          {lista.map((j) => (
            <li key={j.id}>
              <span>
                {j.creador} <small>(partida {j.id})</small>
              </span>
              <button type="button" class="boton suave" aria-pressed={elegida === j.id} onClick={() => setElegida(elegida === j.id ? null : j.id)}>
                {elegida === j.id ? 'Escogida' : 'Jugar'}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>{lista ? 'No hay partidas abiertas. Crea una y espera a que alguien entre.' : 'Buscando partidas…'}</p>
      )}
      <h2>{rival ? `Jugar contra ${rival}` : 'Crear una partida'}</h2>
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      <Escoger
        largo={4}
        conNombre
        ayuda="El número que tendrán que sacar:"
        accion={rival ? 'Entrar' : 'Crear partida'}
        alListo={async (numero, nombre) => {
          setError(null)
          try {
            const pase = await (elegida !== null && rival ? unirse(elegida, nombre, numero) : crear(nombre, numero))
            ir('vivo/' + pase.id)
          } catch (e) {
            setElegida(null)
            setError(mensaje(e))
          }
        }}
      />
      {pod && <p class="ayuda">Responde el servidor {pod}.</p>}
    </main>
  )
}

export function SalaServidor({ id }: { id: number }) {
  const pase = useMemo(() => pasePara(id), [id])
  const sesion = useMemo(() => (pase ? abrirServidor(pase) : null), [pase])
  useEffect(() => () => sesion?.salir(), [sesion])
  if (!sesion)
    return (
      <main class="pagina">
        <Encabezado titulo="Partida ajena" />
        <p>En este equipo no hay ningún jugador de esa partida.</p>
        <a class="boton fuerte" href="#/vivo">
          Ver las partidas abiertas
        </a>
      </main>
    )
  return <Partida sesion={sesion} clave={'s' + id} />
}
