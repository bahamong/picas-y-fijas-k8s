import { useState } from 'preact/hooks'
import { guardaDeVerdad, olvidarTodo } from '../datos/almacen'
import { CASILLAS, leerMarcas, resumir, type Modo } from '../datos/marcas'
import type { Largo } from '../juego/numero'
import { Confirmar, Encabezado, Opciones, OpcionesLargo } from '../piezas/comunes'
import { rachaActual } from './dia'

const MODOS: readonly (readonly [Modo, string])[] = [
  ['solo', 'Solo'],
  ['dia', 'Día'],
  ['maquina', 'Máquina'],
  ['enlace', 'Enlace'],
  ['vivo', 'En vivo'],
]

export function Marcas() {
  const [todas, setTodas] = useState(leerMarcas)
  const ultima = todas.at(-1)
  const [modo, setModo] = useState<Modo>(ultima?.modo ?? 'solo')
  const [largo, setLargo] = useState<Largo>(ultima?.largo ?? 4)
  const cifras = modo === 'dia' ? 4 : largo
  const r = resumir(todas.filter((m) => m.modo === modo && m.largo === cifras))
  const tope = Math.max(1, ...r.reparto)
  const dias = rachaActual()

  return (
    <main class="pagina">
      <Encabezado titulo="Mis marcas" />
      <div class="ajustes">
        <Opciones titulo="Forma de jugar" valor={modo} opciones={MODOS} alCambiar={setModo} />
        {modo !== 'dia' && <OpcionesLargo valor={largo} alCambiar={setLargo} />}
      </div>
      {r.jugadas === 0 ? (
        <section class="vacio">
          <p>Aún no hay partidas terminadas aquí. Juega una y verás en cuántos intentos la sacas.</p>
          <a class="boton fuerte" href={modo === 'solo' ? '#/solo' : '#/' + modo}>
            Jugar
          </a>
        </section>
      ) : (
        <section class="marcas">
          <dl>
            <div>
              <dt>Jugadas</dt>
              <dd>{r.jugadas}</dd>
            </div>
            <div>
              <dt>{modo === 'maquina' || modo === 'vivo' ? 'Ganadas' : 'Resueltas'}</dt>
              <dd>{r.ganadas}</dd>
            </div>
            <div>
              <dt>Mejor</dt>
              <dd>{r.mejor ?? '–'}</dd>
            </div>
            <div>
              <dt>Promedio</dt>
              <dd>{r.promedio?.toLocaleString('es-CO', { maximumFractionDigits: 1 }) ?? '–'}</dd>
            </div>
            {modo === 'dia' && (
              <div>
                <dt>Días seguidos</dt>
                <dd>{dias}</dd>
              </div>
            )}
          </dl>
          {r.ganadas > 0 && (
            <>
              <h2>En cuántos intentos</h2>
              <ol class="reparto">
                {r.reparto.map((n, i) => (
                  <li key={i} aria-label={`${i + 1}${i + 1 === CASILLAS ? ' o más' : ''} intentos: ${n} ${n === 1 ? 'vez' : 'veces'}`}>
                    <span aria-hidden="true">
                      {i + 1}
                      {i + 1 === CASILLAS && '+'}
                    </span>
                    <i aria-hidden="true" style={{ '--p': n / tope }} data-cero={n === 0 || undefined} />
                    <span aria-hidden="true">{n || ''}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      )}
      {!guardaDeVerdad && <p class="nota-red">Este navegador no deja guardar datos. Tus marcas se perderán al cerrar la página.</p>}
      {todas.length > 0 && (
        <Confirmar
          texto="Borrar mis datos de este equipo"
          pregunta="¿Seguro? Se borran marcas, partidas y retos. Toca otra vez"
          alConfirmar={() => {
            olvidarTodo()
            setTodas([])
          }}
        />
      )}
    </main>
  )
}
