import { useState } from 'preact/hooks'
import { fechaDe } from '../juego/dia'
import { esIntentos } from '../juego/duelo'
import { enPalabras, esLargo, esNumero, intentosEnPalabras, numeroAlAzar, probar, type Intento, type Largo } from '../juego/numero'
import { guardar, leer } from '../datos/almacen'
import { useGuardado } from '../datos/gancho'
import { anotar } from '../datos/marcas'
import { anunciar } from '../piezas/anuncio'
import { Confirmar, Encabezado, Encerrado, OpcionesLargo } from '../piezas/comunes'
import { esNotas, SIN_NOTAS, type Notas } from '../piezas/teclado'
import { InterruptorAyudas, Tablero } from './tablero'

export interface PartidaSolo {
  largo: Largo
  secreto: string
  intentos: Intento[]
  notas: Notas
  rendido: boolean
}

export const esPartidaSolo = (x: unknown): x is PartidaSolo => {
  const p = x as PartidaSolo
  return !!p && esLargo(p.largo) && esNumero(p.secreto, p.largo) && esIntentos(p.intentos, p.largo) && esNotas(p.notas) && typeof p.rendido === 'boolean'
}

const nueva = (largo: Largo): PartidaSolo => ({ largo, secreto: numeroAlAzar(largo), intentos: [], notas: SIN_NOTAS, rendido: false })

export const acerto = (intentos: readonly Intento[], largo: number) => intentos.at(-1)?.fijas === largo

export function anunciarIntento(i: Intento, largo: number) {
  anunciar(i.fijas === largo ? `¡Lo sacaste! Era ${[...i.n].join(' ')}.` : `${[...i.n].join(' ')}: ${enPalabras(i)}.`)
}

const largoGuardado = () => leer('largo', esLargo) ?? 4

export function Solo() {
  const [largo, setLargo] = useState<Largo>(largoGuardado)
  const [p, setP] = useGuardado(`solo:${largo}`, esPartidaSolo, () => nueva(largo))
  const logrado = acerto(p.intentos, largo)
  const terminado = logrado || p.rendido

  const cerrar = (gano: boolean, i: number) => anotar({ modo: 'solo', largo, i, g: gano, f: fechaDe(new Date()) })

  return (
    <main class="pagina">
      <Encabezado titulo="Jugar solo" />
      <div class="ajustes">
        <OpcionesLargo
          valor={largo}
          alCambiar={(l) => {
            guardar('largo', l)
            setLargo(l)
          }}
        />
        <InterruptorAyudas />
      </div>
      <Tablero
        key={largo}
        largo={largo}
        intentos={p.intentos}
        notas={p.notas}
        terminado={terminado}
        conAyudas
        alAnotar={(notas) => setP({ ...p, notas })}
        alProbar={(n) => {
          const i = probar(p.secreto, n)
          setP({ ...p, intentos: [...p.intentos, i] })
          anunciarIntento(i, largo)
          if (i.fijas === largo) cerrar(true, p.intentos.length + 1)
        }}
        pie={
          p.intentos.length > 0 && (
            <Confirmar
              texto="Rendirme"
              pregunta="¿Seguro? Toca otra vez para ver el número"
              alConfirmar={() => {
                setP({ ...p, rendido: true })
                cerrar(false, p.intentos.length)
              }}
            />
          )
        }
        final={
          <section class="final">
            <h2>{logrado ? '¡Lo sacaste!' : 'Era este'}</h2>
            <Encerrado n={p.secreto} logrado={logrado} />
            <p>{logrado ? `En ${intentosEnPalabras(p.intentos.length)}.` : 'La próxima sale.'}</p>
            <div class="fila">
              <button type="button" class="boton fuerte" onClick={() => setP(nueva(largo))}>
                Jugar otra vez
              </button>
              <a class="boton suave" href="#/marcas">
                Ver mis marcas
              </a>
            </div>
            <p class="ayuda">Al lado de cada intento está cuántos números seguían siendo posibles.</p>
          </section>
        }
      />
    </main>
  )
}
