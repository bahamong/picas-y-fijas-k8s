import { Component, type ComponentChildren, type FunctionComponent } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { Como } from './pantallas/como'
import { Dia } from './pantallas/dia'
import { AbrirEnlace, Enlace, VerReto } from './pantallas/enlace'
import { Inicio } from './pantallas/inicio'
import { Maquina } from './pantallas/maquina'
import { Marcas } from './pantallas/marcas'
import { EnPareja } from './pantallas/pareja'
import { Solo } from './pantallas/solo'
import { ConAyudas } from './pantallas/tablero'
import { Anuncios } from './piezas/anuncio'
import { Encabezado } from './piezas/comunes'
import { useRuta } from './rutas'

const SERVIDOR = !!import.meta.env.VITE_SERVIDOR

/** El modo en vivo se descarga solo cuando alguien entra a él. */
const cargarVivo: () => Promise<FunctionComponent<{ codigo?: string | undefined }>> = SERVIDOR
  ? () =>
      import('./pantallas/vivo-servidor').then(
        (m) =>
          ({ codigo }) =>
            codigo ? <m.SalaServidor key={codigo} id={Number(codigo)} /> : <m.VivoServidor />,
      )
  : () =>
      import('./pantallas/vivo').then(
        (m) =>
          ({ codigo }) =>
            codigo ? <m.Sala key={codigo} codigo={codigo} /> : <m.Vivo />,
      )

function Vivo({ codigo }: { codigo?: string | undefined }) {
  const [P, setP] = useState<FunctionComponent<{ codigo?: string | undefined }> | 'fallo' | null>(null)
  useEffect(() => {
    cargarVivo().then(
      (x) => setP(() => x),
      () => setP('fallo'),
    )
  }, [])
  if (P && P !== 'fallo') return <P codigo={codigo} />
  return (
    <main class="pagina">
      <Encabezado titulo="En vivo" />
      {P === 'fallo' ? (
        <>
          <p role="alert">No se pudo cargar este modo. Revisa tu conexión a internet y recarga la página.</p>
          <button type="button" class="boton fuerte" onClick={() => location.reload()}>
            Recargar
          </button>
        </>
      ) : (
        <p role="status">Cargando…</p>
      )}
    </main>
  )
}

function Pantalla() {
  const [a, b] = useRuta()
  switch (a) {
    case 'solo':
      return <Solo />
    case 'dia':
      return <Dia />
    case 'maquina':
      return <Maquina />
    case 'pareja':
      return <EnPareja />
    case 'enlace':
      return <Enlace />
    case 'r':
      return <AbrirEnlace key={b} codigo={b ?? ''} />
    case 'reto':
      return <VerReto key={b} id={b ?? ''} />
    case 'vivo':
      return <Vivo codigo={b} />
    case 'marcas':
      return <Marcas />
    case 'como':
      return <Como parte={b} />
    default:
      return <Inicio />
  }
}

class Red extends Component<{ children: ComponentChildren }, { fallo: boolean }> {
  override state = { fallo: false }
  static override getDerivedStateFromError = () => ({ fallo: true })
  override componentDidCatch(e: unknown) {
    console.error(e)
  }
  override render() {
    if (!this.state.fallo) return this.props.children
    return (
      <main class="pagina">
        <h1>Algo falló en esta pantalla</h1>
        <p>Recarga la página. Tus partidas guardadas no se pierden.</p>
        <button type="button" class="boton fuerte" onClick={() => location.assign(location.href.split('#')[0]!)}>
          Recargar
        </button>
      </main>
    )
  }
}

export function App() {
  return (
    <Red>
      <ConAyudas>
        <Pantalla />
        <Anuncios />
      </ConAyudas>
    </Red>
  )
}
