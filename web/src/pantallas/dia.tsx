import { useEffect, useState } from 'preact/hooks'
import { esFecha, fechaDe, numeroDelDia, ordinal, racha, textoParaCompartir } from '../juego/dia'
import { esIntentos } from '../juego/duelo'
import { intentosEnPalabras, probar, type Intento } from '../juego/numero'
import { useGuardado } from '../datos/gancho'
import { anotar, leerMarcas } from '../datos/marcas'
import { Compartir, Confirmar, Encabezado, Encerrado } from '../piezas/comunes'
import { esNotas, SIN_NOTAS, type Notas } from '../piezas/teclado'
import { direccion } from '../rutas'
import { acerto, anunciarIntento } from './solo'
import { Tablero } from './tablero'

export interface PartidaDia {
  fecha: string
  intentos: Intento[]
  notas: Notas
  rendido: boolean
}

export const esPartidaDia = (x: unknown): x is PartidaDia => {
  const p = x as PartidaDia
  return !!p && esFecha(p.fecha) && esIntentos(p.intentos, 4) && esNotas(p.notas) && typeof p.rendido === 'boolean'
}

const nueva = (fecha: string): PartidaDia => ({ fecha, intentos: [], notas: SIN_NOTAS, rendido: false })

export const rachaActual = () => racha(new Set(leerMarcas().filter((m) => m.modo === 'dia' && m.g).map((m) => m.f)), fechaDe(new Date()))

function useHoy() {
  const [hoy, setHoy] = useState(() => fechaDe(new Date()))
  useEffect(() => {
    const f = () => setHoy(fechaDe(new Date()))
    const t = setInterval(f, 30_000)
    document.addEventListener('visibilitychange', f)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', f)
    }
  }, [])
  return hoy
}

export function Dia() {
  const hoy = useHoy()
  const [guardada, setP] = useGuardado('dia', esPartidaDia, () => nueva(hoy))
  const secretoDe = (p: PartidaDia) => numeroDelDia(p.fecha)
  const cerrada = (p: PartidaDia) => p.rendido || acerto(p.intentos, 4)
  const [aMediasAlAbrir] = useState(guardada.fecha === hoy || (guardada.intentos.length > 0 && !cerrada(guardada)) ? guardada.fecha : null)

  // Si la medianoche llega a mitad de la partida, se termina la que estaba abierta.
  const aMedias = guardada.fecha === aMediasAlAbrir && guardada.intentos.length > 0
  const p = guardada.fecha === hoy || aMedias ? guardada : nueva(hoy)

  const logrado = acerto(p.intentos, 4)
  const n = ordinal(p.fecha)
  const dias = rachaActual()

  return (
    <main class="pagina">
      <Encabezado titulo="El número del día" />
      <p class="ayuda subtitulo">
        N.º {n}. Es el mismo para todo el mundo y cambia a medianoche.
        {p.fecha !== hoy && ' Este es de un día anterior; al acabar podrás jugar el de hoy.'}
      </p>
      <Tablero
        key={p.fecha}
        largo={4}
        intentos={p.intentos}
        notas={p.notas}
        terminado={cerrada(p)}
        alAnotar={(notas) => setP({ ...p, notas })}
        alProbar={(num) => {
          const i = probar(secretoDe(p), num)
          setP({ ...p, intentos: [...p.intentos, i] })
          anunciarIntento(i, 4)
          if (i.fijas === 4) anotar({ modo: 'dia', largo: 4, i: p.intentos.length + 1, g: true, f: p.fecha })
        }}
        pie={
          p.intentos.length > 0 && (
            <Confirmar
              texto="Rendirme"
              pregunta="¿Seguro? Toca otra vez para ver el número"
              alConfirmar={() => {
                setP({ ...p, rendido: true })
                anotar({ modo: 'dia', largo: 4, i: p.intentos.length, g: false, f: p.fecha })
              }}
            />
          )
        }
        final={
          <section class="final">
            <h2>{logrado ? '¡Lo sacaste!' : 'Era este'}</h2>
            <Encerrado n={secretoDe(p)} logrado={logrado} />
            <p>
              {logrado && `En ${intentosEnPalabras(p.intentos.length)}. `}
              {dias > 1 && `Llevas ${dias} días seguidos. `}
              {p.fecha === hoy ? 'Mañana hay otro.' : ''}
            </p>
            {p.fecha !== hoy && (
              <button type="button" class="boton fuerte" onClick={() => setP(nueva(hoy))}>
                Jugar el de hoy
              </button>
            )}
            {logrado && (
              <Compartir
                asunto="Picas y fijas"
                url={direccion('dia')}
                texto={textoParaCompartir(`Picas y fijas N.º ${n}: ${intentosEnPalabras(p.intentos.length)}`, p.intentos, direccion('dia'))}
              />
            )}
            <a class="enlace" href="#/solo">
              Seguir jugando solo
            </a>
          </section>
        }
      />
    </main>
  )
}
