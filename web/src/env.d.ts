/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** '1' when the Python server delivers the page. */
  readonly VITE_SERVER?: string
  /** Comma-separated Nostr relays; only for the tests. */
  readonly VITE_RELAYS?: string
}
