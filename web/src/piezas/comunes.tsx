import type { ComponentChildren } from 'preact'
import { useEffect, useId, useRef, useState } from 'preact/hooks'
import { LARGOS, numeroAlAzar, type Largo } from '../juego/numero'
import { limpiarNombre, NOMBRE_MAX } from '../juego/enlace'
import { useNombre } from '../datos/gancho'
import { anunciar } from './anuncio'
import { useCifras } from './cifras'
import { Entrada, Numero } from './cuaderno'
import { Teclado } from './teclado'

export function Encabezado({ titulo, children }: { titulo: string; children?: ComponentChildren }) {
  useEffect(() => {
    document.title = `${titulo} | Picas y fijas`
  }, [titulo])
  return (
    <header class="encabezado">
      <a class="volver" href="#/" aria-label="Volver al inicio">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M20 12.3C15 11.6 9 11.8 4.5 12.2M10.5 5.5C8.8 8 6.5 10.5 4.3 12.2c2.4 1.7 4.8 4 6.5 6.6" />
        </svg>
      </a>
      <h1>{titulo}</h1>
      {children}
    </header>
  )
}

export function Opciones<T extends string | number>({
  titulo,
  valor,
  opciones,
  alCambiar,
}: {
  titulo: string
  valor: T
  opciones: readonly (readonly [T, string])[]
  alCambiar: (x: T) => void
}) {
  const nombre = useId()
  return (
    <fieldset class={opciones.length > 3 ? 'opciones larga' : 'opciones'}>
      <legend>{titulo}</legend>
      {opciones.map(([v, texto]) => (
        <label key={v}>
          <input type="radio" name={nombre} checked={v === valor} onChange={() => alCambiar(v)} />
          <span>{texto}</span>
        </label>
      ))}
    </fieldset>
  )
}

export const OpcionesLargo = (p: { valor: Largo; alCambiar: (l: Largo) => void }) => (
  <Opciones titulo="Cifras" opciones={LARGOS.map((l) => [l, String(l)] as const)} {...p} />
)

export function CampoNombre({ etiqueta = 'Tu nombre', valor, alCambiar, error }: { etiqueta?: string; valor: string; alCambiar: (x: string) => void; error?: string | null }) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (error) campo.current?.focus()
  }, [error])
  return (
    <div class="campo">
      <label for={id}>{etiqueta}</label>
      <input
        ref={campo}
        id={id}
        value={valor}
        maxLength={NOMBRE_MAX}
        autocomplete="off"
        enterkeyhint="done"
        aria-invalid={!!error}
        aria-describedby={error ? id + 'e' : undefined}
        onInput={(e) => alCambiar(e.currentTarget.value)}
      />
      {error && (
        <p class="error" id={id + 'e'}>
          {error}
        </p>
      )}
    </div>
  )
}

interface PropsEscoger {
  largo: Largo
  ayuda: string
  accion: string
  /** Pide también el nombre y lo recuerda. */
  conNombre?: boolean
  alListo: (numero: string, nombre: string) => void
  children?: ComponentChildren
}

/** Formulario para escoger el número secreto propio. */
export function Escoger({ largo, ayuda, accion, conNombre, alListo, children }: PropsEscoger) {
  const [nombre, setNombre] = useNombre()
  const [error, setError] = useState<string | null>(null)
  const cifras = useCifras(largo, {
    alEnviar(n) {
      const limpio = limpiarNombre(nombre)
      if (conNombre && !limpio) {
        setError('Escribe tu nombre para que la otra persona sepa quién eres.')
        return
      }
      cifras.vaciar()
      alListo(n, limpio)
    },
  })
  return (
    <div class="escoger">
      {children}
      {conNombre && (
        <CampoNombre
          valor={nombre}
          error={error}
          alCambiar={(x) => {
            setError(null)
            setNombre(x)
          }}
        />
      )}
      <p class="ayuda">{ayuda}</p>
      <Entrada cifras={cifras} etiqueta="Tu número secreto" />
      <Teclado
        cifras={cifras}
        accion={accion}
        extra={
          <button type="button" class="boton suave" onClick={() => cifras.fijar(numeroAlAzar(largo))}>
            Al azar
          </button>
        }
      />
    </div>
  )
}

export function MiNumero({ n }: { n: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <button type="button" class="mi-numero" aria-expanded={visible} onClick={() => setVisible(!visible)}>
      <span>Tu número:</span> {visible ? <Numero n={n} /> : <span class="tapado">toca para verlo</span>}
    </button>
  )
}

/** Botón que pide confirmar en el mismo lugar. */
export function Confirmar({ texto, pregunta, alConfirmar }: { texto: string; pregunta: string; alConfirmar: () => void }) {
  const [seguro, setSeguro] = useState(false)
  useEffect(() => {
    if (!seguro) return
    const t = setTimeout(() => setSeguro(false), 5000)
    return () => clearTimeout(t)
  }, [seguro])
  return (
    <button
      type="button"
      class={seguro ? 'enlace peligro' : 'enlace'}
      onClick={() => {
        if (seguro) alConfirmar()
        setSeguro(!seguro)
      }}
    >
      {seguro ? pregunta : texto}
    </button>
  )
}

/** El círculo rojo del profesor alrededor de la respuesta correcta. */
export function Encerrado({ n, logrado }: { n: string; logrado: boolean }) {
  return (
    <p class={logrado ? 'encerrado logrado' : 'encerrado'} data-largo={n.length}>
      <Numero n={n} />
      {logrado && (
        <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M150 9C96-3 18 8 7 38c-9 27 58 38 104 34 50-4 88-20 82-42C187 9 118 2 62 13" />
        </svg>
      )}
    </p>
  )
}

export function Compartir({ texto, url, asunto }: { texto: string; url: string; asunto: string }) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null)
  const todo = texto.includes(url) ? texto : `${texto}\n${url}`
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(todo)
      setCopiado('si')
      anunciar('Copiado')
    } catch {
      setCopiado('no')
    }
  }
  return (
    <div class="compartir">
      <div class="fila">
        <a class="boton fuerte" href={`https://wa.me/?text=${encodeURIComponent(todo)}`} target="_blank" rel="noopener noreferrer">
          Enviar por WhatsApp
        </a>
        <button type="button" class="boton suave" onClick={copiar}>
          {copiado === 'si' ? 'Copiado' : 'Copiar'}
        </button>
        {'share' in navigator && (
          <button type="button" class="boton suave" onClick={() => void navigator.share({ title: asunto, text: todo }).catch(() => {})}>
            Más opciones
          </button>
        )}
      </div>
      {copiado === 'no' && (
        <label class="campo">
          El navegador no dejó copiar. Selecciona el texto y cópialo:
          <textarea readOnly rows={3} value={todo} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  )
}
