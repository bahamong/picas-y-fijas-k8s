import { think, type Level } from './machine'
import type { Guess, Size } from './number'

export interface Request {
  id: number
  size: Size
  clues: Guess[]
  level: Level
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  self.postMessage({ id: data.id, n: think(data.size, data.clues, data.level) })
}
