import { useEffect, useRef, useState } from 'preact/hooks'
import { fechaDe } from '../juego/dia'
import { esDuelo, jugar, nuevoDuelo, rendirse, turno, type Duelo } from '../juego/duelo'
import { enPalabras, intentosEnPalabras, numeroAlAzar, repaso, type Largo } from '../juego/numero'
import { NIVELES, type Nivel } from '../juego/maquina'
import { Pensador } from '../juego/pensador'

import { useGuardado } from '../datos/gancho'
import { anotar } from '../datos/marcas'
import { anunciar } from '../piezas/anuncio'
import { useCifras } from '../piezas/cifras'
import { Confirmar, Encabezado, Encerrado, Escoger, MiNumero, Opciones, OpcionesLargo } from '../piezas/comunes'
import { anotarCifra, esNotas, SIN_NOTAS, Teclado, type Notas } from '../piezas/teclado'
import { MesaDuelo } from './mesa-duelo'
import { Ayudas, InterruptorAyudas } from './tablero'

interface ContraMaquina {
  duelo: Duelo | null
  nivel: Nivel
  largo: Largo
  notas: Notas
}

export const esContraMaquina = (x: unknown): x is ContraMaquina => {
  const p = x as ContraMaquina
  return !!p && (p.duelo === null || esDuelo(p.duelo)) && NIVELES.includes(p.nivel) && [3, 4, 5].includes(p.largo) && esNotas(p.notas)
}

const TEXTO: Record<Nivel, string> = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' }
const DETALLE: Record<Nivel, string> = {
  facil: 'Se le olvidan casi todas las pistas.',
  media: 'Juega bien, pero a veces se distrae.',
  dificil: 'Usa todas las pistas y busca el número que más descarta.',
}

export function Maquina() {
  const [p, setP] = useGuardado('maquina', esContraMaquina, () => ({ duelo: null, nivel: 'media', largo: 4, notas: SIN_NOTAS }) as ContraMaquina)
  if (!p.duelo)
    return (
      <main class="pagina">
        <Encabezado titulo="Contra la máquina" />
        <Escoger
          key={p.largo}
          largo={p.largo}
          ayuda="Escribe el número que la máquina tendrá que sacar. Ella no lo mira: solo ve las picas y fijas."
          accion="Empezar"
          alListo={(n) => setP({ ...p, notas: SIN_NOTAS, duelo: nuevoDuelo(p.largo, [n, numeroAlAzar(p.largo)]) })}
        >
          <div class="ajustes">
            <Opciones titulo="Nivel" valor={p.nivel} opciones={NIVELES.map((n) => [n, TEXTO[n]] as const)} alCambiar={(nivel) => setP({ ...p, nivel })} />
            <OpcionesLargo valor={p.largo} alCambiar={(largo) => setP({ ...p, largo })} />
          </div>
          <p class="ayuda">{DETALLE[p.nivel]}</p>
        </Escoger>
      </main>
    )
  return <Jugando p={p} duelo={p.duelo} setP={setP} />
}

function Jugando({ p, duelo, setP }: { p: ContraMaquina; duelo: Duelo; setP: (x: ContraMaquina) => void }) {
  const toca = turno(duelo)
  const fin = duelo.ganador !== null
  const pensador = useRef<Pensador | null>(null)
  const ultimo = useRef(p)
  ultimo.current = p
  const [lenta, setLenta] = useState(false)

  useEffect(() => () => pensador.current?.cerrar(), [])
  useEffect(() => {
    if (toca !== 1) return
    let vivo = true
    const p0 = (pensador.current ??= new Pensador())
    const demora = new Promise((r) => setTimeout(r, 650))
    const aviso = setTimeout(() => setLenta(true), 2500)
    void Promise.all([p0.pedir(duelo.largo, duelo.intentos[1], p.nivel), demora]).then(([n]) => {
      clearTimeout(aviso)
      if (!vivo) return
      const d = jugar(duelo, 1, n)
      const i = d.intentos[1].at(-1)!
      anunciar(`La máquina probó ${[...i.n].join(' ')}: ${enPalabras(i)}. ${d.ganador === 1 ? 'Sacó tu número.' : 'Te toca.'}`)
      if (d.ganador === 1) anotar({ modo: 'maquina', largo: d.largo, i: d.intentos[0].length, g: false, f: fechaDe(new Date()) })
      setLenta(false)
      setP({ ...ultimo.current, duelo: d })
    })
    return () => {
      vivo = false
      clearTimeout(aviso)
    }
  }, [toca, duelo])

  const cifras = useCifras(duelo.largo, {
    activo: toca === 0,
    alEnviar(n) {
      if (toca !== 0) return
      const d = jugar(duelo, 0, n)
      const i = d.intentos[0].at(-1)!
      cifras.vaciar()
      anunciar(`${[...n].join(' ')}: ${enPalabras(i)}.${d.ganador === 0 ? ' ¡Ganaste!' : ''}`)
      if (d.ganador === 0) anotar({ modo: 'maquina', largo: d.largo, i: d.intentos[0].length, g: true, f: fechaDe(new Date()) })
      setP({ ...p, duelo: d })
    },
    anotar: (d) => setP({ ...p, notas: anotarCifra(p.notas, d) }),
  })
  const gane = duelo.ganador === 0

  return (
    <main class="pagina">
      <Encabezado titulo="Contra la máquina" />
      <MesaDuelo
        largo={duelo.largo}
        activo={toca}
        entrada={toca === 0 ? cifras : null}
        lados={[
          { nombre: 'Tú', intentos: duelo.intentos[0], quedan: fin ? repaso(duelo.largo, duelo.intentos[0]) : undefined },
          {
            nombre: 'Máquina',
            intentos: duelo.intentos[1],
            quedan: fin ? repaso(duelo.largo, duelo.intentos[1]) : undefined,
            espera: lenta ? 'Sigue pensando…' : 'Pensando…',
          },
        ]}
        arriba={
          <div class="ajustes">
            <MiNumero n={duelo.secretos[0]} />
            {!fin && <InterruptorAyudas />}
          </div>
        }
      >
        {fin ? (
          <section class="final">
            <h2>{gane ? '¡Ganaste!' : 'Ganó la máquina'}</h2>
            <Encerrado n={duelo.secretos[1]} logrado={gane} />
            <p>
              {gane
                ? `Sacaste su número en ${intentosEnPalabras(duelo.intentos[0].length)}.`
                : `Ese era su número.${duelo.intentos[1].at(-1)?.fijas === duelo.largo ? ` Ella sacó el tuyo en ${intentosEnPalabras(duelo.intentos[1].length)}.` : ''}`}
            </p>
            <button type="button" class="boton fuerte" onClick={() => setP({ ...p, duelo: null, notas: SIN_NOTAS })}>
              Jugar otra vez
            </button>
          </section>
        ) : (
          <>
            <Ayudas largo={duelo.largo} intentos={duelo.intentos[0]} escrito={cifras.completo} />
            <div class="pie">
              <Confirmar
                texto="Rendirme"
                pregunta="¿Seguro? Toca otra vez para rendirte"
                alConfirmar={() => {
                  if (duelo.intentos[0].length) {
                    anotar({ modo: 'maquina', largo: duelo.largo, i: duelo.intentos[0].length, g: false, f: fechaDe(new Date()) })
                    setP({ ...p, duelo: rendirse(duelo, 0) })
                  } else {
                    setP({ ...p, duelo: null })
                  }
                }}
              />
            </div>
            <Teclado cifras={cifras} accion="Probar" notas={p.notas} alAnotar={(notas) => setP({ ...p, notas })} />
          </>
        )}
      </MesaDuelo>
    </main>
  )
}
