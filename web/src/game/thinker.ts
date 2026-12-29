import { think, type Level } from './machine'
import type { Guess, Size } from './number'

/** Asks a separate thread for the move. If the browser cannot create one, works it out right here. */
export class Thinker {
  private worker: Worker | null = null
  private current = 0
  private waiting: ((n: string) => void) | null = null
  private withoutWorker: (() => void) | null = null

  constructor() {
    try {
      this.worker = new Worker(new URL('./machine.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data }: MessageEvent<{ id: number; n: string }>) => {
        if (data.id === this.current) this.waiting?.(data.n)
      }
      this.worker.onerror = () => {
        this.worker = null
        this.withoutWorker?.()
      }
    } catch {
      this.worker = null
    }
  }

  ask(size: Size, clues: Guess[], level: Level): Promise<string> {
    const id = ++this.current
    return new Promise((done) => {
      this.waiting = done
      this.withoutWorker = () => {
        if (id === this.current) done(think(size, clues, level))
      }
      if (this.worker) this.worker.postMessage({ id, size, clues, level })
      else this.withoutWorker()
    })
  }

  close() {
    this.current++
    this.waiting = this.withoutWorker = null
    this.worker?.terminate()
    this.worker = null
  }
}
