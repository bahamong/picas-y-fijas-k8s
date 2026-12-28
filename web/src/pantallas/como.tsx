import { useEffect, useRef } from 'preact/hooks'
import { calificar } from '../juego/numero'
import { Encabezado } from '../piezas/comunes'
import { Numero, Puntaje } from '../piezas/cuaderno'

const SECRETO = '8310'
const EJEMPLOS: [string, string][] = [
  ['3815', 'El 1 está en su puesto. El 3 y el 8 están, pero en otro lugar.'],
  ['2679', 'Ninguna está. Parece mal intento, pero descarta cuatro cifras de una vez.'],
  ['8310', 'Cuatro fijas: ese es el número.'],
]

export function Como({ parte }: { parte?: string | undefined }) {
  const datos = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (parte === 'datos') datos.current?.scrollIntoView()
  }, [parte])
  return (
    <main class="pagina texto">
      <Encabezado titulo="Cómo se juega" />
      <p>
        Hay un número secreto con cifras del 0 al 9 que <b>no se repiten</b>. Puede empezar por cero. En cada intento escribes un número y recibes:
      </p>
      <ul class="clave">
        <li>
          <Puntaje fijas={1} picas={0} />
          <span>
            <b>Una fija</b> por cada cifra correcta en su puesto.
          </span>
        </li>
        <li>
          <Puntaje fijas={0} picas={1} />
          <span>
            <b>Una pica</b> por cada cifra correcta en otro puesto.
          </span>
        </li>
      </ul>
      <p>Los círculos no dicen cuál cifra es: primero van las fijas y luego las picas. Descubrirlo es el juego.</p>

      <h2>Un ejemplo</h2>
      <p>
        Si el número secreto es <b>8310</b>:
      </p>
      <ol class="ejemplos">
        {EJEMPLOS.map(([n, texto]) => (
          <li key={n}>
            <div class="renglon">
              <Numero n={n} />
              <Puntaje {...calificar(SECRETO, n)} />
            </div>
            <p>{texto}</p>
          </li>
        ))}
      </ol>

      <h2>Para sacarlo más rápido</h2>
      <ul>
        <li>Empieza con cifras distintas en los dos primeros intentos: así pruebas ocho de las diez.</li>
        <li>Prueba solo números que cuadren con todas las respuestas anteriores.</li>
        <li>Usa «Tachar» para marcar las cifras descartadas y las seguras.</li>
        <li>En «Jugar solo», las ayudas te avisan si un intento contradice tus pistas y cuántos números quedan.</li>
      </ul>

      <h2>Con teclado</h2>
      <p>Las cifras escriben, Enter prueba, Retroceso borra y las flechas cambian de casilla. Mayúsculas y una cifra la marcan en las notas.</p>

      <h2 ref={datos} id="datos">
        Tus datos
      </h2>
      <p>
        No hay cuentas, anuncios ni seguimiento. Tu nombre, tus partidas y tus marcas se guardan solo en este navegador y puedes borrarlos en{' '}
        <a href="#/marcas">Mis marcas</a>.
      </p>
      {import.meta.env.VITE_SERVIDOR ? (
        <p>En el modo en vivo, tu nombre, tu número y tus intentos pasan por este servidor, que los guarda en memoria mientras dura la partida.</p>
      ) : (
        <>
          <p>
            <b>Reto por enlace:</b> tu nombre y tu número viajan dentro del enlace, disfrazados. Los ve quien lo reciba y la aplicación que uses para
            enviarlo.
          </p>
          <p>
            <b>En vivo:</b> los celulares se conectan directamente. Para encontrarse usan servidores públicos (relevos Nostr, y STUN de Google y
            Cloudflare) que ven tu dirección IP, igual que la otra persona. Tu nombre y tus intentos viajan cifrados.
          </p>
          <p>El sitio está alojado en GitHub Pages, que registra las visitas como cualquier página web.</p>
        </>
      )}
      <p>Una vez abierto, el juego funciona sin internet, menos el modo en vivo.</p>
    </main>
  )
}
