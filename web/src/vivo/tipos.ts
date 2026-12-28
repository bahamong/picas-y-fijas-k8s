import type { Largo } from '../juego/numero'

/** Un intento propio puede estar a la espera de que el rival lo califique. */
export interface IntentoVivo {
  n: string
  fijas?: number
  picas?: number
}

export interface EstadoVivo {
  fase: 'esperando' | 'jugando' | 'terminada'
  /** Si ahora mismo hay comunicación con el rival. */
  conectado: boolean
  rival: string | null
  largo: Largo
  miNumero: string
  mios: IntentoVivo[]
  suyos: IntentoVivo[]
  miTurno: boolean
  gane: boolean | null
  porRendirse: boolean
  /** Se conoce al terminar. */
  numeroRival: string | null
  /** null: aún no se puede comprobar; false: las respuestas del rival no cuadran con su número. */
  honesto: boolean | null
  rivalQuiereRevancha: boolean
  problema: 'llena' | 'version' | 'no-existe' | 'servidor' | 'red' | null
}

/** Lo que la pantalla necesita, sin importar si detrás hay conexión directa o servidor. */
export interface Sesion {
  readonly estado: EstadoVivo
  alCambiar(f: () => void): () => void
  jugar(n: string): void
  rendirse(): void
  /** null cuando este tipo de sesión no permite revancha en la misma sala. */
  revancha: ((numero: string) => void) | null
  salir(): void
}
