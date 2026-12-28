import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import type { Cifras } from './cifras'

/** Una letra por cifra: '-' sin marca, 'x' descartada, 'o' segura. */
export type Notas = string
export const SIN_NOTAS: Notas = '----------'
export const esNotas = (x: unknown): x is Notas => typeof x === 'string' && /^[-xo]{10}$/.test(x)

export function anotarCifra(notas: Notas, d: string): Notas {
  const i = Number(d)
  const sigue = { '-': 'x', x: 'o', o: '-' }[notas[i]!] ?? '-'
  return notas.slice(0, i) + sigue + notas.slice(i + 1)
}

const NOMBRE: Record<string, string> = { x: ', descartada', o: ', segura', '-': '' }

interface Props {
  cifras: Cifras
  accion: string
  notas?: Notas
  alAnotar?: (n: Notas) => void
  extra?: ComponentChildren
}

export function Teclado({ cifras, accion, notas, alAnotar, extra }: Props) {
  const [lapiz, setLapiz] = useState(false)
  const anotando = lapiz && !!alAnotar && notas !== undefined
  return (
    <div class="teclado">
      <p class="aviso" aria-hidden="true">
        {cifras.aviso ?? (anotando ? 'Toca una cifra: una vez la tacha, dos veces la marca como segura.' : '')}
      </p>
      <div class="teclas" role="group" aria-label={anotando ? 'Marcar cifras' : 'Cifras'}>
        {[...'1234567890'].map((d) => {
          const nota = notas?.[Number(d)] ?? '-'
          const puesta = cifras.celdas.includes(d)
          return (
            <button
              key={d}
              type="button"
              class="tecla"
              data-nota={nota}
              data-puesta={puesta || undefined}
              aria-label={d + NOMBRE[nota]}
              onClick={() => (anotando ? alAnotar!(anotarCifra(notas!, d)) : cifras.poner(d))}
            >
              <span>{d}</span>
            </button>
          )
        })}
      </div>
      <div class="acciones">
        {alAnotar && (
          <button type="button" class="boton suave" aria-pressed={lapiz} onClick={() => setLapiz(!lapiz)}>
            Tachar
          </button>
        )}
        {extra}
        <button type="button" class="boton suave" onClick={cifras.borrar}>
          Borrar
        </button>
        <button type="button" class="boton fuerte" aria-disabled={!cifras.completo} onClick={cifras.enviar}>
          {accion}
        </button>
      </div>
    </div>
  )
}
