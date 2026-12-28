import { pensar, type Nivel } from './maquina'
import type { Intento, Largo } from './numero'

export interface Pedido {
  id: number
  largo: Largo
  pistas: Intento[]
  nivel: Nivel
}

self.onmessage = ({ data }: MessageEvent<Pedido>) => {
  self.postMessage({ id: data.id, n: pensar(data.largo, data.pistas, data.nivel) })
}
