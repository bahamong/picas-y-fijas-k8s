import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { enPalabras, type Largo } from '../juego/numero'
import type { IntentoVivo } from '../vivo/tipos'
import type { Cifras } from './cifras'

/** Fijas llenas, picas vacías. No señalan qué cifra es: eso hay que deducirlo. */
export function Puntaje({ fijas, picas, nuevo }: { fijas: number; picas: number; nuevo?: boolean }) {
  const total = fijas + picas
  return (
    <span class={nuevo ? 'puntaje nuevo' : 'puntaje'} role="img" aria-label={enPalabras({ fijas, picas })}>
      {total === 0 && <i class="nada" />}
      {Array.from({ length: total }, (_, i) => (
        <i key={i} class={i < fijas ? 'fija' : 'pica'} style={{ '--i': i }} />
      ))}
    </span>
  )
}

export const Numero = ({ n }: { n: string }) => (
  <span class="numero">
    <span class="solo-lector">{[...n].join(' ')}</span>
    {[...n].map((c, i) => (
      <b key={i} aria-hidden="true">
        {c}
      </b>
    ))}
  </span>
)

interface PropsHoja {
  titulo: string
  largo: Largo
  intentos: readonly IntentoVivo[]
  /** Cuántos números quedaban después de cada intento (al terminar). */
  quedan?: readonly number[] | undefined
  entrada?: Cifras | null | undefined
  children?: ComponentChildren
}

/** Los renglones de la partida. El intento nuevo se escribe en el siguiente renglón. */
export function Hoja({ titulo, largo, intentos, quedan, entrada, children }: PropsHoja) {
  const inicio = useRef(intentos.length)
  if (intentos.length < inicio.current) inicio.current = intentos.length
  const fin = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (intentos.length > 3) fin.current?.scrollIntoView({ block: 'nearest' })
  }, [intentos.length])
  return (
    <section class="hoja" data-largo={largo} aria-label={titulo}>
      {intentos.length > 0 && (
        <ol>
          {intentos.map((x, i) => (
            <li key={i} class="renglon">
              <span class="orden" aria-hidden="true">
                {i + 1}
              </span>
              <Numero n={x.n} />
              {x.fijas === undefined ? (
                <span class="puntaje espera" role="img" aria-label="Esperando respuesta" />
              ) : (
                <Puntaje fijas={x.fijas} picas={x.picas!} nuevo={i >= inicio.current && i === intentos.length - 1} />
              )}
              {quedan?.[i] !== undefined && (
                <span class="quedan">
                  <span>{quedan[i] === 1 ? 'quedaba' : 'quedaban'}</span> {quedan[i]!.toLocaleString('es-CO')}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {entrada && <Entrada cifras={entrada} orden={intentos.length + 1} />}
      {children}
      <div ref={fin} class="fin-hoja" />
    </section>
  )
}

export function Entrada({ cifras, orden, etiqueta = 'Tu intento' }: { cifras: Cifras; orden?: number; etiqueta?: string }) {
  return (
    <div class="renglon entrada" role="group" aria-label={etiqueta} data-largo={cifras.largo}>
      {orden && (
        <span class="orden" aria-hidden="true">
          {orden}
        </span>
      )}
      <span class="numero">
        {cifras.celdas.map((c, i) => (
          <button
            key={i}
            type="button"
            class="casilla"
            aria-pressed={i === cifras.sel}
            aria-label={`Casilla ${i + 1}: ${c ?? 'vacía'}`}
            onClick={() => cifras.elegir(i)}
          >
            {c}
          </button>
        ))}
      </span>
    </div>
  )
}
