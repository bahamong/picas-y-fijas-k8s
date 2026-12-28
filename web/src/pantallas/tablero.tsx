import { createContext, type ComponentChildren } from 'preact'
import { useContext, useMemo } from 'preact/hooks'
import { cuadra, posibles, repaso, type Intento, type Largo } from '../juego/numero'
import { useAyudas } from '../datos/gancho'
import { useCifras } from '../piezas/cifras'
import { Hoja } from '../piezas/cuaderno'
import { anotarCifra, Teclado, type Notas } from '../piezas/teclado'

interface Props {
  largo: Largo
  intentos: readonly Intento[]
  notas: Notas
  terminado: boolean
  alProbar: (n: string) => void
  alAnotar: (n: Notas) => void
  /** Sin ayudas en los retos, para que todos jueguen igual. */
  conAyudas?: boolean
  titulo?: string
  /** Lo que se muestra al terminar, en lugar del teclado. */
  final: ComponentChildren
  pie?: ComponentChildren
}

/** Una persona sacando un número: sirve para jugar solo, para el número del día y para los retos. */
export function Tablero({ largo, intentos, notas, terminado, alProbar, alAnotar, conAyudas, titulo = 'Tus intentos', final, pie }: Props) {
  const cifras = useCifras(largo, {
    activo: !terminado,
    alEnviar(n) {
      cifras.vaciar()
      alProbar(n)
    },
    anotar: (d) => alAnotar(anotarCifra(notas, d)),
  })
  const quedan = useMemo(() => (terminado ? repaso(largo, intentos) : undefined), [terminado, largo, intentos])
  return (
    <div class="mesa">
      <Hoja titulo={titulo} largo={largo} intentos={intentos} quedan={quedan} entrada={terminado ? null : cifras}>
        {!terminado && conAyudas && <Ayudas largo={largo} intentos={intentos} escrito={cifras.completo} />}
      </Hoja>
      <div class="lateral">
        {!terminado && pie && <div class="pie">{pie}</div>}
        {terminado ? final : <Teclado cifras={cifras} accion="Probar" notas={notas} alAnotar={alAnotar} />}
      </div>
    </div>
  )
}

export function Ayudas({ largo, intentos, escrito }: { largo: Largo; intentos: readonly Intento[]; escrito: string | null }) {
  const [activas] = useAyudasCompartidas()
  const quedan = useMemo(() => (activas ? posibles(largo, intentos).length : 0), [activas, largo, intentos])
  if (!activas) return null
  const repetido = escrito && intentos.some((i) => i.n === escrito)
  return (
    <p class="pista" role="status">
      {repetido
        ? 'Ese número ya lo probaste.'
        : escrito && !cuadra(escrito, intentos)
          ? 'Ese número no cuadra con tus pistas. Puedes probarlo igual.'
          : quedan === 1
            ? 'Solo queda 1 número posible.'
            : `Quedan ${quedan.toLocaleString('es-CO')} números posibles.`}
    </p>
  )
}

const Contexto = createContext<[boolean, (x: boolean) => void]>([false, () => {}])
export const useAyudasCompartidas = () => useContext(Contexto)
export function ConAyudas({ children }: { children: ComponentChildren }) {
  return <Contexto.Provider value={useAyudas()}>{children}</Contexto.Provider>
}

export function InterruptorAyudas() {
  const [activas, setActivas] = useAyudasCompartidas()
  return (
    <label class="interruptor">
      <input type="checkbox" role="switch" checked={activas} onChange={() => setActivas(!activas)} />
      <span>Ayudas</span>
    </label>
  )
}
