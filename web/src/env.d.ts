/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** '1' cuando la página la entrega el servidor en Python. */
  readonly VITE_SERVIDOR?: string
  /** Relevos Nostr separados por coma; solo para las pruebas. */
  readonly VITE_RELEVOS?: string
}
