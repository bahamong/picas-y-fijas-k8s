import { pensar, type Nivel } from './maquina'
import type { Intento, Largo } from './numero'

/** Pide la jugada a un hilo aparte. Si el navegador no puede crearlo, la calcula aquí. */
export class Pensador {
  private hilo: Worker | null = null
  private turno = 0
  private espera: ((n: string) => void) | null = null

  constructor() {
    try {
      this.hilo = new Worker(new URL('./maquina.worker.ts', import.meta.url), { type: 'module' })
      this.hilo.onmessage = ({ data }: MessageEvent<{ id: number; n: string }>) => {
        if (data.id === this.turno) this.espera?.(data.n)
      }
      this.hilo.onerror = () => {
        this.hilo = null
        this.sinHilo?.()
      }
    } catch {
      this.hilo = null
    }
  }

  private sinHilo: (() => void) | null = null

  pedir(largo: Largo, pistas: Intento[], nivel: Nivel): Promise<string> {
    const id = ++this.turno
    return new Promise((listo) => {
      this.espera = listo
      this.sinHilo = () => {
        if (id === this.turno) listo(pensar(largo, pistas, nivel))
      }
      if (this.hilo) this.hilo.postMessage({ id, largo, pistas, nivel })
      else this.sinHilo()
    })
  }

  cerrar() {
    this.turno++
    this.espera = this.sinHilo = null
    this.hilo?.terminate()
    this.hilo = null
  }
}
