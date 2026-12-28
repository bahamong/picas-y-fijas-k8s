import { useEffect, useMemo, useState } from 'preact/hooks'
import { fechaDe } from '../juego/dia'
import { codificar, descifrar, limpiarNombre, nuevoId, type Mensaje } from '../juego/enlace'
import { intentosEnPalabras, probar, type Largo } from '../juego/numero'
import { useGuardado, useNombre } from '../datos/gancho'
import { anotar } from '../datos/marcas'
import { acabado, CLAVE_RETOS, depurar, esRetos, misIntentos, pasoDe, poner, recibir, resultado, retoNuevo, type Reto } from '../datos/retos'
import { Compartir, Confirmar, Encabezado, Encerrado, Escoger, MiNumero, OpcionesLargo } from '../piezas/comunes'
import { cambiarPor, direccion, ir } from '../rutas'
import { anunciarIntento } from './solo'
import { Tablero } from './tablero'

function useRetos(): [Reto[], (r: Reto) => void, (id: string) => void] {
  const [lista, setLista] = useGuardado(CLAVE_RETOS, esRetos, () => [])
  const sanos = useMemo(() => depurar(lista), [lista])
  return [sanos, (r) => setLista(poner(sanos, r)), (id) => setLista(sanos.filter((x) => x.id !== id))]
}

const AVISO = 'El número va disfrazado dentro del enlace. No se ve a simple vista, pero alguien con conocimientos técnicos podría descubrirlo.'

const RESUMEN = {
  enviar: 'Esperando que te lo devuelvan',
  jugar: 'Te toca jugar',
  devolver: 'Falta devolver el reto',
  esperar: 'Esperando el resultado',
  resultado: 'Terminado',
}

export function Enlace() {
  const [retos, guardarReto, borrar] = useRetos()
  const [largo, setLargo] = useState<Largo>(4)
  return (
    <main class="pagina">
      <Encabezado titulo="Reto por enlace" />
      <ol class="pasos">
        <li>Escoges un número y mandas el enlace.</li>
        <li>La otra persona lo saca cuando pueda y te manda el suyo.</li>
        <li>Gana quien use menos intentos.</li>
      </ol>
      <Escoger
        key={largo}
        largo={largo}
        conNombre
        ayuda="El número que tendrán que sacar:"
        accion="Crear reto"
        alListo={(numero) => {
          const r = retoNuevo(nuevoId(), numero)
          guardarReto(r)
          ir('reto/' + r.id)
        }}
      >
        <div class="ajustes">
          <OpcionesLargo valor={largo} alCambiar={setLargo} />
        </div>
      </Escoger>
      {retos.length > 0 && (
        <section class="lista-retos">
          <h2>Tus retos</h2>
          <ul>
            {retos.map((r) => (
              <li key={r.id}>
                <a href={'#/reto/' + r.id}>
                  <strong>{r.rival ?? 'Sin respuesta todavía'}</strong>
                  <span>
                    {RESUMEN[pasoDe(r)]}, {new Date(r.t).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                  </span>
                </a>
                <Confirmar texto="Borrar" pregunta="¿Borrar?" alConfirmar={() => borrar(r.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

/** Llega alguien con un enlace: se guarda el reto y se muestra. */
export function AbrirEnlace({ codigo }: { codigo: string }) {
  const [retos, guardarReto] = useRetos()
  const m = useMemo(() => descifrar(codigo), [codigo])
  useEffect(() => {
    if (!m) return
    guardarReto(recibir(retos, m))
    cambiarPor('reto/' + m.id)
  }, [m])
  if (m) return null
  return (
    <main class="pagina">
      <Encabezado titulo="Enlace incompleto" />
      <p>Este enlace llegó cortado o cambiado. Pide que te lo manden de nuevo y ábrelo tocándolo, sin copiarlo a mano.</p>
      <a class="boton fuerte" href="#/enlace">
        Crear un reto nuevo
      </a>
    </main>
  )
}

function Envio({ mensaje, texto }: { mensaje: Mensaje; texto: string }) {
  const url = useMemo(() => direccion('r/' + codificar(mensaje)), [JSON.stringify(mensaje)])
  return <Compartir asunto="Picas y fijas" texto={texto} url={url} />
}

export function VerReto({ id }: { id: string }) {
  const [retos, guardarReto] = useRetos()
  const [nombre] = useNombre()
  const r = retos.find((x) => x.id === id)
  if (!r)
    return (
      <main class="pagina">
        <Encabezado titulo="Reto no encontrado" />
        <p>Este reto no está guardado en este equipo. Si te mandaron un enlace, ábrelo de nuevo.</p>
        <a class="boton fuerte" href="#/enlace">
          Ir a mis retos
        </a>
      </main>
    )

  const yo = limpiarNombre(nombre) || 'Alguien'
  const rival = r.rival ?? 'La otra persona'
  const paso = pasoDe(r)

  if (paso === 'enviar')
    return (
      <main class="pagina">
        <Encabezado titulo="Tu reto está listo" />
        <section class="escoger">
          <MiNumero n={r.miNumero!} />
          <Envio
            texto={`${yo} te reta a picas y fijas. Saca su número de ${r.miNumero!.length} cifras:`}
            mensaje={{ tipo: 'reto', id, nombre: yo, numero: r.miNumero! }}
          />
          <p>Cuando te devuelvan el reto, abre ese enlace en este mismo equipo.</p>
          <p class="ayuda">{AVISO}</p>
        </section>
      </main>
    )

  if (paso === 'resultado' && !r.suNumero) return <Resultado r={r} rival={rival} yo={yo} />
  const largo = r.suNumero!.length as Largo
  const fin = acabado(r)

  return (
    <main class="pagina">
      <Encabezado titulo={`Reto de ${rival}`} />
      {!fin && (
        <p class="ayuda subtitulo">
          {r.suyos === null
            ? `Saca el número de ${rival} en los menos intentos posibles.`
            : r.suyos
              ? `${rival} sacó tu número en ${intentosEnPalabras(r.suyos)}. Ahora saca el suyo.`
              : `${rival} se rindió con tu número. Saca el suyo y ganas.`}
        </p>
      )}
      <Tablero
        largo={largo}
        intentos={r.intentos}
        notas={r.notas}
        terminado={fin}
        alAnotar={(notas) => guardarReto({ ...r, notas })}
        alProbar={(n) => {
          const i = probar(r.suNumero!, n)
          guardarReto({ ...r, intentos: [...r.intentos, i] })
          anunciarIntento(i, largo)
          if (i.fijas === largo) anotar({ modo: 'enlace', largo, i: r.intentos.length + 1, g: true, f: fechaDe(new Date()) })
        }}
        pie={
          <Confirmar
            texto="Rendirme"
            pregunta="¿Seguro? Toca otra vez para ver el número"
            alConfirmar={() => {
              guardarReto({ ...r, rendido: true })
              anotar({ modo: 'enlace', largo, i: r.intentos.length, g: false, f: fechaDe(new Date()) })
            }}
          />
        }
        final={
          <section class="final">
            <h2>{r.rendido ? 'Era este' : '¡Lo sacaste!'}</h2>
            <Encerrado n={r.suNumero!} logrado={!r.rendido} />
            {!r.rendido && <p>En {intentosEnPalabras(r.intentos.length)}.</p>}
            {paso === 'devolver' && (
              <Escoger
                largo={largo}
                conNombre
                ayuda={`Ahora escoge el número que ${rival} tendrá que sacar:`}
                accion="Devolver el reto"
                alListo={(miNumero) => guardarReto({ ...r, miNumero })}
              />
            )}
            {paso === 'esperar' && (
              <>
                <MiNumero n={r.miNumero!} />
                <p>Mándale tu reto a {rival}. Cuando juegue, te enviará el resultado.</p>
                <Envio
                  texto={r.rendido ? `${yo} se rindió con tu número. ¿Puedes sacar el suyo?` : `${yo} sacó tu número en ${intentosEnPalabras(r.intentos.length)}. ¿Puedes sacar el suyo en menos?`}
                  mensaje={{ tipo: 'vuelta', id, nombre: yo, numero: r.miNumero!, suyos: misIntentos(r) }}
                />
                <p class="ayuda">{AVISO}</p>
              </>
            )}
            {paso === 'resultado' && <Balance r={r} rival={rival} yo={yo} />}
          </section>
        }
      />
    </main>
  )
}

function Balance({ r, rival, yo }: { r: Reto; rival: string; yo: string }) {
  const quien = resultado(r)
  const cuenta = (n: number) => (n ? intentosEnPalabras(n) : 'se rindió')
  const conocido = !!r.suNumero
  return (
    <div class="balance">
      <h2>{!conocido ? 'Reto terminado' : quien === -1 ? 'Ganaste el reto' : quien === 1 ? `Ganó ${rival}` : 'Quedaron empatados'}</h2>
      <dl>
        {conocido && (
          <div>
            <dt>Tú</dt>
            <dd>{misIntentos(r) ? cuenta(misIntentos(r)) : 'te rendiste'}</dd>
          </div>
        )}
        <div>
          <dt>{rival}</dt>
          <dd>{cuenta(r.suyos!)}</dd>
        </div>
      </dl>
      {r.mio && conocido && (
        <Envio
          texto={quien === -1 ? `${yo} ganó el reto. Mira cómo quedaron:` : quien === 1 ? 'Ganaste el reto. Mira cómo quedamos:' : 'Quedamos empatados. Mira el resultado:'}
          mensaje={{ tipo: 'final', id: r.id, nombre: yo, suyos: misIntentos(r), tuyos: r.suyos! }}
        />
      )}
      <a class="enlace" href="#/enlace">
        Crear otro reto
      </a>
    </div>
  )
}

function Resultado({ r, rival, yo }: { r: Reto; rival: string; yo: string }) {
  return (
    <main class="pagina">
      <Encabezado titulo={`Reto con ${rival}`} />
      <section class="final">
        <Balance r={r} rival={rival} yo={yo} />
      </section>
    </main>
  )
}
