import type { ComponentChildren } from 'preact'
import type { Largo } from '../juego/numero'
import type { IntentoVivo } from '../vivo/tipos'
import type { Cifras } from '../piezas/cifras'
import { Hoja } from '../piezas/cuaderno'

interface Lado {
  nombre: string
  intentos: readonly IntentoVivo[]
  quedan?: readonly number[] | undefined
  /** Texto en el renglón siguiente cuando es su turno y no escribe aquí. */
  espera?: string | undefined
}

interface Props {
  largo: Largo
  lados: [Lado, Lado]
  /** De quién es el turno. */
  activo: 0 | 1 | null
  /** Se escribe en la columna activa. */
  entrada: Cifras | null
  arriba?: ComponentChildren
  children: ComponentChildren
}

/** Dos columnas, como se juega en el papel. */
export function MesaDuelo({ largo, lados, activo, entrada, arriba, children }: Props) {
  return (
    <div class="mesa duelo">
      <div class="columnas">
        {arriba}
        {lados.map((l, i) => (
          <div key={i} class="columna" data-activa={activo === i || undefined}>
            <h2>{l.nombre}</h2>
            <Hoja titulo={l.nombre === 'Tú' ? 'Tus intentos' : `Intentos de ${l.nombre}`} largo={largo} intentos={l.intentos} quedan={l.quedan} entrada={activo === i ? entrada : null}>
              {activo === i && !entrada && l.espera && <p class="espera-turno">{l.espera}</p>}
            </Hoja>
          </div>
        ))}
      </div>
      <div class="lateral">{children}</div>
    </div>
  )
}
