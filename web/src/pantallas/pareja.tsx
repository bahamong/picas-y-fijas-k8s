import { useState } from 'preact/hooks'
import { limpiarNombre } from '../juego/enlace'
import { esDuelo, jugar, nuevoDuelo, otro, rendirse, turno, type Duelo } from '../juego/duelo'
import { enPalabras, intentosEnPalabras, repaso, type Largo } from '../juego/numero'
import { useGuardado } from '../datos/gancho'
import { anunciar } from '../piezas/anuncio'
import { useCifras } from '../piezas/cifras'
import { CampoNombre, Confirmar, Encabezado, Encerrado, Escoger, OpcionesLargo } from '../piezas/comunes'
import { Teclado } from '../piezas/teclado'
import { MesaDuelo } from './mesa-duelo'

interface Pareja {
  nombres: [string, string]
  largo: Largo
  duelo: Duelo | null
}

export const esPareja = (x: unknown): x is Pareja => {
  const p = x as Pareja
  return (
    !!p &&
    Array.isArray(p.nombres) &&
    p.nombres.length === 2 &&
    p.nombres.every((n) => typeof n === 'string') &&
    [3, 4, 5].includes(p.largo) &&
    (p.duelo === null || esDuelo(p.duelo))
  )
}

/** Dos personas con un solo celular. Los intentos se ven; solo se tapan los números secretos. */
export function EnPareja() {
  const [p, setP] = useGuardado('pareja', esPareja, () => ({ nombres: ['', ''], largo: 4, duelo: null }) as Pareja)
  const [fase, setFase] = useState<'nombres' | 'primero' | 'pasar' | 'segundo'>('nombres')
  const [primero, setPrimero] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (p.duelo) return <Jugando p={p} duelo={p.duelo} setP={setP} />
  const [a, b] = p.nombres

  return (
    <main class="pagina">
      <Encabezado titulo="Dos en este celular" />
      {fase === 'nombres' && (
        <form
          class="escoger"
          onSubmit={(e) => {
            e.preventDefault()
            const nombres = [limpiarNombre(a) || 'Jugador 1', limpiarNombre(b) || 'Jugador 2'] as [string, string]
            if (nombres[0].toLowerCase() === nombres[1].toLowerCase()) return setError('Usen nombres distintos para no confundirse.')
            setP({ ...p, nombres })
            setFase('primero')
          }}
        >
          <CampoNombre etiqueta="Primera persona" valor={a} alCambiar={(x) => setP({ ...p, nombres: [x, b] })} />
          <CampoNombre
            etiqueta="Segunda persona"
            valor={b}
            error={error}
            alCambiar={(x) => {
              setError(null)
              setP({ ...p, nombres: [a, x] })
            }}
          />
          <OpcionesLargo valor={p.largo} alCambiar={(largo) => setP({ ...p, largo })} />
          <button class="boton fuerte">Escoger los números</button>
        </form>
      )}
      {fase === 'primero' && (
        <Escoger
          key="1"
          largo={p.largo}
          ayuda={`${a}, escribe tu número secreto sin que ${b} lo vea.`}
          accion="Guardar"
          alListo={(n) => {
            setPrimero(n)
            setFase('pasar')
          }}
        />
      )}
      {fase === 'pasar' && (
        <section class="escoger relevo">
          <h2>Pásale el celular a {b}</h2>
          <p>El número de {a} ya quedó guardado y tapado.</p>
          <button type="button" class="boton fuerte" onClick={() => setFase('segundo')}>
            Soy {b}
          </button>
        </section>
      )}
      {fase === 'segundo' && (
        <Escoger
          key="2"
          largo={p.largo}
          ayuda={`${b}, escribe tu número secreto sin que ${a} lo vea.`}
          accion="Empezar"
          alListo={(n) => {
            setFase('nombres')
            setP({ ...p, duelo: nuevoDuelo(p.largo, [primero, n]) })
          }}
        />
      )}
    </main>
  )
}

function Jugando({ p, duelo, setP }: { p: Pareja; duelo: Duelo; setP: (x: Pareja) => void }) {
  const toca = turno(duelo)
  const fin = duelo.ganador !== null
  const cifras = useCifras(duelo.largo, {
    activo: toca !== null,
    alEnviar(n) {
      if (toca === null) return
      const d = jugar(duelo, toca, n)
      cifras.vaciar()
      anunciar(`${enPalabras(d.intentos[toca].at(-1)!)}. ${d.ganador === null ? `Le toca a ${p.nombres[otro(toca)]}.` : `Ganó ${p.nombres[toca]}.`}`)
      setP({ ...p, duelo: d })
    },
  })
  const g = duelo.ganador ?? 0
  const lado = (i: 0 | 1) => ({ nombre: p.nombres[i], intentos: duelo.intentos[i], quedan: fin ? repaso(duelo.largo, duelo.intentos[i]) : undefined })

  return (
    <main class="pagina">
      <Encabezado titulo="Dos en este celular" />
      <MesaDuelo largo={duelo.largo} activo={toca} entrada={cifras} lados={[lado(0), lado(1)]}>
        {fin ? (
          <section class="final">
            <h2>Ganó {p.nombres[g]}</h2>
            <Encerrado n={duelo.secretos[otro(g)]} logrado={duelo.intentos[g].at(-1)?.fijas === duelo.largo} />
            <p>
              {duelo.intentos[g].at(-1)?.fijas === duelo.largo
                ? `Sacó el número de ${p.nombres[otro(g)]} en ${intentosEnPalabras(duelo.intentos[g].length)}.`
                : `${p.nombres[otro(g)]} se rindió. Ese era su número.`}{' '}
              El de {p.nombres[g]} era {duelo.secretos[g]}.
            </p>
            <button type="button" class="boton fuerte" onClick={() => setP({ ...p, duelo: null })}>
              Jugar otra vez
            </button>
          </section>
        ) : (
          <>
            <p class="turno">
              Le toca a <strong>{p.nombres[toca!]}</strong>
            </p>
            <div class="pie">
              <Confirmar texto="Terminar la partida" pregunta={`¿Seguro? Toca otra vez y ${p.nombres[toca!]} se rinde`} alConfirmar={() => setP({ ...p, duelo: rendirse(duelo, toca!) })} />
            </div>
            <Teclado cifras={cifras} accion="Probar" />
          </>
        )}
      </MesaDuelo>
    </main>
  )
}
