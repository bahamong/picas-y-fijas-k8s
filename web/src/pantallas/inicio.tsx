import { useEffect } from 'preact/hooks'
import { fechaDe } from '../juego/dia'
import { leer } from '../datos/almacen'
import { leerMarcas } from '../datos/marcas'
import { leerRetos, pasoDe } from '../datos/retos'
import { Numero, Puntaje } from '../piezas/cuaderno'
import { BotonTema } from '../piezas/tema'
import { acerto, esPartidaSolo } from './solo'
import { esPartidaDia, rachaActual } from './dia'
import { esContraMaquina } from './maquina'
import { esPareja } from './pareja'

function useEstados() {
  const hoy = fechaDe(new Date())
  const dia = leer('dia', esPartidaDia)
  const delDia = dia?.fecha === hoy ? dia : null
  const resuelto = delDia && acerto(delDia.intentos, 4)
  const dias = rachaActual()
  const solo = [3, 4, 5].some((l) => {
    const p = leer(`solo:${l}`, esPartidaSolo)
    return !!p && p.intentos.length > 0 && !p.rendido && !acerto(p.intentos, p.largo)
  })
  const maquina = leer('maquina', esContraMaquina)?.duelo
  const pareja = leer('pareja', esPareja)?.duelo
  const pendientes = leerRetos().filter((r) => pasoDe(r) === 'jugar' || pasoDe(r) === 'devolver').length
  return {
    nuevo: leerMarcas().length === 0,
    dia: resuelto
      ? `Hoy lo sacaste en ${delDia.intentos.length}.${dias > 1 ? ` ${dias} días seguidos.` : ''}`
      : delDia?.intentos.length && !delDia.rendido
        ? 'Lo tienes a medias.'
        : null,
    solo: solo ? 'Tienes una partida a medias.' : null,
    maquina: maquina && maquina.ganador === null ? 'Tienes una partida a medias.' : null,
    pareja: pareja && pareja.ganador === null ? 'Hay una partida a medias.' : null,
    enlace: pendientes ? (pendientes === 1 ? 'Tienes 1 reto por jugar.' : `Tienes ${pendientes} retos por jugar.`) : null,
  }
}

export function Inicio() {
  const e = useEstados()
  useEffect(() => {
    document.title = 'Picas y fijas'
  }, [])
  const modos: [string, string, string, string | null][] = [
    ['dia', 'El número del día', 'El mismo para todo el mundo. Cambia a medianoche.', e.dia],
    ['maquina', 'Contra la máquina', 'Ella saca tu número y tú el de ella.', e.maquina],
    ['pareja', 'Dos en este celular', 'Se turnan y lo van pasando.', e.pareja],
    ['enlace', 'Reto por enlace', 'Mándalo por WhatsApp y que lo jueguen cuando puedan.', e.enlace],
    ['vivo', 'En vivo', 'Cada persona en su celular, al mismo tiempo.', null],
  ]
  return (
    <main class="pagina inicio">
      <header class="portada">
        <h1>Picas y fijas</h1>
        <BotonTema />
      </header>
      <div class="portada-cuerpo">
        <section class="ejemplo" aria-label="Ejemplo">
          <p>Hay un número secreto de cuatro cifras distintas. Escribes uno y te dicen qué tan cerca estás.</p>
          <div class="renglon">
            <Numero n="3815" />
            <Puntaje fijas={1} picas={2} />
          </div>
          <ul class="clave">
            <li>
              <Puntaje fijas={1} picas={0} />
              <span>
                <b>Fija:</b> cifra correcta y en su puesto.
              </span>
            </li>
            <li>
              <Puntaje fijas={0} picas={1} />
              <span>
                <b>Pica:</b> cifra correcta, pero en otro puesto.
              </span>
            </li>
          </ul>
          <div class="fila">
            <a class="boton fuerte grande" href="#/solo">
              {e.solo ? 'Seguir jugando' : 'Jugar'}
            </a>
            <a class="enlace" href="#/como">
              Cómo se juega
            </a>
          </div>
        </section>
        <nav class="modos" aria-label="Otras formas de jugar">
          <ul>
            {modos.map(([ruta, titulo, detalle, estado]) => (
              <li key={ruta}>
                <a href={'#/' + ruta}>
                  <strong>{titulo}</strong>
                  <span>{estado ? <mark>{estado}</mark> : detalle}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <footer class="pie-pagina">
        {!e.nuevo && <a href="#/marcas">Mis marcas</a>}
        <a href="#/como/datos">Tus datos</a>
        <a href="https://github.com/bahamong/picas-y-fijas-k8s">Código</a>
      </footer>
    </main>
  )
}
