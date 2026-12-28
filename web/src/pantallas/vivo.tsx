import { useEffect, useState } from 'preact/hooks'
import { fechaDe } from '../juego/dia'
import { enPalabras, intentosEnPalabras, type Largo } from '../juego/numero'
import { anotar } from '../datos/marcas'
import { esTexto, guardar, leer } from '../datos/almacen'
import { anunciar } from '../piezas/anuncio'
import { useCifras } from '../piezas/cifras'
import { Compartir, Confirmar, Encabezado, Encerrado, Escoger, MiNumero, OpcionesLargo } from '../piezas/comunes'
import { anotarCifra, esNotas, SIN_NOTAS, Teclado } from '../piezas/teclado'
import { useGuardado } from '../datos/gancho'
import { direccion, ir } from '../rutas'
import { leerSala, nuevaSala } from '../vivo/sala'
import type { EstadoVivo, Sesion } from '../vivo/tipos'
import { MesaDuelo } from './mesa-duelo'

type Datos = { nombre: string; numero: string; largo: Largo }

/** Datos recién escritos, de camino a la sala. */
let porEntrar: (Datos & { sala: string }) | null = null

export function Vivo() {
  const [largo, setLargo] = useState<Largo>(4)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <main class="pagina">
      <Encabezado titulo="En vivo" />
      <p class="ayuda subtitulo">Cada persona en su celular, por turnos. Gana quien saque primero el número del otro.</p>
      <form
        class="codigo"
        onSubmit={(e) => {
          e.preventDefault()
          const s = leerSala(codigo)
          if (s) ir('vivo/' + s.sala)
          else setError('El código tiene un número y cinco letras, por ejemplo 4KMTXR.')
        }}
      >
        <div class="campo">
          <label for="codigo">¿Te dieron un código?</label>
          <div class="fila">
            <input
              id="codigo"
              value={codigo}
              maxLength={10}
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              aria-invalid={!!error}
              aria-describedby={error ? 'codigo-e' : undefined}
              onInput={(e) => {
                setError(null)
                setCodigo(e.currentTarget.value.toUpperCase())
              }}
            />
            <button class="boton suave">Entrar</button>
          </div>
          {error && (
            <p class="error" id="codigo-e">
              {error}
            </p>
          )}
        </div>
      </form>
      <h2>Crear una partida</h2>
      <Escoger
        key={largo}
        largo={largo}
        conNombre
        ayuda="El número que tendrán que sacar:"
        accion="Crear partida"
        alListo={(numero, nombre) => {
          const sala = nuevaSala(largo)
          porEntrar = { sala, nombre, numero, largo }
          guardar('vivo:creada', sala)
          ir('vivo/' + sala)
        }}
      >
        <div class="ajustes">
          <OpcionesLargo valor={largo} alCambiar={setLargo} />
        </div>
      </Escoger>
      <Privacidad />
    </main>
  )
}

const Privacidad = () => (
  <details class="nota">
    <summary>Qué sale de tu celular en este modo</summary>
    <p>
      Los dos celulares se conectan directamente. Para encontrarse usan servidores públicos de otras personas y empresas (relevos Nostr, y
      servidores STUN de Google y Cloudflare), que ven tu dirección IP. La otra persona también puede verla. Tu nombre y tus intentos viajan
      cifrados y solo los lee la otra persona. Tu número se le muestra al terminar, para comprobar que nadie hizo trampa.
    </p>
  </details>
)

export function Sala({ codigo }: { codigo: string }) {
  const s = leerSala(codigo)
  const [sesion, setSesion] = useState<Sesion | null | 'cargando' | 'fallo'>('cargando')

  const abrir = async (datos: Datos | null) => {
    setSesion('cargando')
    try {
      const { abrirDirecta } = await import('../vivo/directa')
      return await abrirDirecta(s!.sala, datos)
    } catch {
      return 'fallo' as const
    }
  }

  useEffect(() => {
    if (!s) return
    let viva: Sesion | null | 'fallo' = null
    let fuera = false
    const datos = porEntrar?.sala === s.sala ? porEntrar : null
    porEntrar = null
    void abrir(datos).then((x) => {
      viva = x
      if (fuera) typeof x === 'object' && x?.salir()
      else setSesion(x)
    })
    return () => {
      fuera = true
      if (viva && viva !== 'fallo') viva.salir()
    }
  }, [codigo])
  // La sesión abierta desde el formulario de quien llega también se cierra al salir.
  useEffect(
    () => () => {
      if (sesion && typeof sesion === 'object') sesion.salir()
    },
    [sesion],
  )

  if (!s)
    return (
      <main class="pagina">
        <Encabezado titulo="Código equivocado" />
        <p>El código tiene un número y cinco letras, por ejemplo 4KMTXR. Revisa que esté completo.</p>
        <a class="boton fuerte" href="#/vivo">
          Escribir otro código
        </a>
      </main>
    )
  if (sesion === 'cargando')
    return (
      <main class="pagina">
        <Encabezado titulo="En vivo" />
        <p role="status">Preparando la partida…</p>
      </main>
    )
  if (sesion === 'fallo')
    return (
      <main class="pagina">
        <Encabezado titulo="En vivo" />
        <p role="alert">
          No se pudo cargar este modo. {navigator.onLine ? 'Puede que haya una versión nueva del juego: recarga la página.' : 'Necesita internet: conéctate y recarga la página.'}
        </p>
        <button type="button" class="boton fuerte" onClick={() => location.reload()}>
          Recargar
        </button>
      </main>
    )
  if (!sesion)
    return (
      <main class="pagina">
        <Encabezado titulo="Te invitaron a jugar" />
        <Escoger
          largo={s.largo}
          conNombre
          ayuda={`Escoge un número de ${s.largo} cifras. La otra persona intentará sacarlo.`}
          accion="Entrar"
          alListo={(numero, nombre) => void abrir({ nombre, numero, largo: s.largo }).then(setSesion)}
        />
        <Privacidad />
      </main>
    )
  return <Partida sesion={sesion} clave={s.sala} invitacion={leer('vivo:creada', esTexto) === s.sala ? s.sala : null} />
}

interface PropsPartida {
  sesion: Sesion
  clave: string
  /** Código para invitar, solo para quien creó la partida. */
  invitacion?: string | null
  /** Qué hacer al terminar cuando no hay revancha en la misma sala. */
  volverA?: string
}

export function Partida({ sesion, clave, invitacion, volverA = 'vivo' }: PropsPartida) {
  const [e, setE] = useState<EstadoVivo>(sesion.estado)
  const [notas, setNotas] = useGuardado('vivo-notas:' + clave, esNotas, () => SIN_NOTAS)
  const [tarda, setTarda] = useState(false)
  const [eligiendo, setEligiendo] = useState(false)
  useEffect(() => {
    setE(sesion.estado)
    return sesion.alCambiar(() => setE(sesion.estado))
  }, [sesion])

  const calificados = e.mios.filter((i) => i.fijas !== undefined).length
  useEffect(() => {
    const i = e.mios.at(-1)
    if (i?.fijas !== undefined && e.fase === 'jugando') anunciar(`${[...i.n].join(' ')}: ${enPalabras(i as { fijas: number; picas: number })}.`)
  }, [calificados])
  useEffect(() => {
    const i = e.suyos.at(-1)
    if (i && e.miTurno) anunciar(`${e.rival} probó ${[...i.n].join(' ')}. Te toca.`)
    if (e.miTurno && document.hidden) document.title = 'Te toca | Picas y fijas'
  }, [e.suyos.length, e.miTurno])
  useEffect(() => {
    if (e.gane === null) return
    const llave = `${clave}:${e.mios.map((i) => i.n).join()}:${e.suyos.map((i) => i.n).join()}`
    if (leer('vivo-anotada', esTexto) === llave) return
    guardar('vivo-anotada', llave)
    if (e.mios.length) anotar({ modo: 'vivo', largo: e.largo, i: e.mios.length, g: e.gane && !e.porRendirse, f: fechaDe(new Date()) })
    anunciar(e.gane ? '¡Ganaste!' : `Ganó ${e.rival}.`)
  }, [e.gane])
  useEffect(() => {
    if (e.conectado) return setTarda(false)
    const t = setTimeout(() => setTarda(true), 30_000)
    return () => clearTimeout(t)
  }, [e.conectado])

  const cifras = useCifras(e.largo, {
    activo: e.miTurno,
    alEnviar(n) {
      if (!e.miTurno) return
      cifras.vaciar()
      sesion.jugar(n)
    },
    anotar: (d) => setNotas(anotarCifra(notas, d)),
  })

  const dificultad = tarda && (
    <p class="nota-red" role="status">
      {navigator.onLine ? (
        <>
          Si la otra persona ya abrió la partida y no se conectan, es posible que alguna de las dos redes no permita la conexión directa. Prueben
          con la misma wifi o jueguen un <a href="#/enlace">reto por enlace</a>, que siempre funciona.
        </>
      ) : (
        'No tienes internet. La partida sigue guardada y se reanuda cuando te conectes.'
      )}
    </p>
  )

  if (e.problema === 'llena' || e.problema === 'version' || e.problema === 'no-existe')
    return (
      <main class="pagina">
        <Encabezado titulo="No se puede entrar" />
        <p role="alert">
          {e.problema === 'llena'
            ? 'En esta partida ya hay dos personas.'
            : e.problema === 'version'
              ? 'La otra persona tiene otra versión del juego. Recarguen la página los dos.'
              : 'Esta partida ya no existe en el servidor.'}
        </p>
        <a class="boton fuerte" href={'#/' + volverA}>
          Crear una partida
        </a>
      </main>
    )

  if (e.fase === 'esperando')
    return (
      <main class="pagina">
        <Encabezado titulo={e.rival ? 'Revancha' : invitacion ? 'Invita a alguien' : 'Entrando a la partida'} />
        <section class="escoger">
          <MiNumero n={e.miNumero} />
          {invitacion && !e.rival ? (
            <>
              <p>
                Código de la partida: <strong class="codigo-sala">{invitacion}</strong>
              </p>
              <Compartir asunto="Picas y fijas" texto={`Te invito a jugar picas y fijas en vivo. Código ${invitacion}:`} url={direccion('vivo/' + invitacion)} />
              <p role="status">Esperando a la otra persona. Deja esta página abierta.</p>
            </>
          ) : (
            <p role="status">{e.rival ? `Esperando a que ${e.rival} escoja su número.` : 'Buscando a la otra persona…'}</p>
          )}
          {dificultad}
        </section>
      </main>
    )

  const fin = e.fase === 'terminada'
  const rival = e.rival ?? 'Rival'
  return (
    <main class="pagina">
      <Encabezado titulo={`Contra ${rival}`} />
      {!e.conectado && !fin && (
        <p class="nota-red" role="status">
          Se perdió la conexión con {rival}. La partida está guardada; esperando a que vuelva.
        </p>
      )}
      {!fin && dificultad}
      <MesaDuelo
        largo={e.largo}
        activo={fin ? null : e.miTurno ? 0 : 1}
        entrada={e.miTurno ? cifras : null}
        lados={[
          { nombre: 'Tú', intentos: e.mios },
          { nombre: rival, intentos: e.suyos, espera: 'Le toca…' },
        ]}
        arriba={
          <div class="ajustes">
            <MiNumero n={e.miNumero} />
          </div>
        }
      >
        {fin ? (
          <section class="final">
            <h2>{e.gane ? '¡Ganaste!' : `Ganó ${rival}`}</h2>
            {e.numeroRival && <Encerrado n={e.numeroRival} logrado={!!e.gane && !e.porRendirse} />}
            <p>
              {e.porRendirse
                ? e.gane
                  ? `${rival} se rindió. Ese era su número.`
                  : 'Te rendiste. Ese era el número.'
                : e.gane
                  ? `Sacaste su número en ${intentosEnPalabras(e.mios.length)}.`
                  : `Ese era su número. Sacó el tuyo en ${intentosEnPalabras(e.suyos.length)}.`}
            </p>
            {e.honesto === true && <p class="ayuda">Partida comprobada: las respuestas de {rival} cuadran con su número.</p>}
            {e.honesto === false && <p class="error">Ojo: las respuestas de {rival} no cuadran con el número que mostró al final.</p>}
            {sesion.revancha &&
              (eligiendo ? (
                <Escoger
                  largo={e.largo}
                  ayuda="Escoge un número nuevo:"
                  accion="Listo"
                  alListo={(n) => {
                    setEligiendo(false)
                    setNotas(SIN_NOTAS)
                    sesion.revancha!(n)
                  }}
                />
              ) : (
                <>
                  {e.rivalQuiereRevancha && <p role="status">{rival} quiere la revancha.</p>}
                  <button type="button" class="boton fuerte" onClick={() => setEligiendo(true)}>
                    {e.rivalQuiereRevancha ? 'Aceptar la revancha' : 'Pedir revancha'}
                  </button>
                </>
              ))}
            <a class={sesion.revancha ? 'enlace' : 'boton fuerte'} href={'#/' + (sesion.revancha ? '' : volverA)}>
              {sesion.revancha ? 'Volver al inicio' : 'Jugar otra partida'}
            </a>
          </section>
        ) : (
          <>
            <p class="turno" role="status">
              {e.miTurno ? (
                <strong>Te toca</strong>
              ) : (
                <>
                  Le toca a <strong>{rival}</strong>
                </>
              )}
            </p>
            <div class="pie">
              <Confirmar texto="Rendirme" pregunta="¿Seguro? Toca otra vez para rendirte" alConfirmar={() => sesion.rendirse()} />
            </div>
            <Teclado cifras={cifras} accion="Probar" notas={notas} alAnotar={setNotas} />
          </>
        )}
      </MesaDuelo>
    </main>
  )
}
