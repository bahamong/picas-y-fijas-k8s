import { joinRoom, type Room } from '@trystero-p2p/nostr'
import type { Size } from '../game/number'
import { read, write } from '../data/storage'
import { isSaved, Match, type Envelope } from './match'
import type { LiveState, Session } from './types'

const RELAYS = import.meta.env.VITE_RELAYS?.split(',')
const APP = 'bahamong.github.io/picas-y-fijas'

/** Session between two browsers connected directly (WebRTC). */
export async function openDirect(room: string, player: { name: string; number: string; size: Size } | null): Promise<Session | null> {
  const key = 'live:' + room
  const listeners = new Set<() => void>()
  let channel: Room | null = null
  let post: ((e: Envelope, to: string) => void) | null = null
  let closed = false

  const send = (e: Envelope, to: string) => post?.(e, to)
  const saved = player ? null : read(key, isSaved)
  if (!player && !saved) return null

  let state: LiveState
  const notify = () => {
    write(key, match.saved())
    state = match.state()
    listeners.forEach((f) => f())
  }
  const match = saved ? Match.resume(saved, send, () => notify()) : await Match.create(player!, send, () => notify())
  state = match.state()
  write(key, match.saved())

  const join = () => {
    channel = joinRoom(
      {
        appId: APP,
        password: room,
        identity: 'none',
        ...(RELAYS ? { relayConfig: { urls: RELAYS, redundancy: RELAYS.length } } : {}),
      },
      room,
    )
    const action = channel.makeAction<any>('card')
    post = (e, to) => void action.send(e, { target: to }).catch(() => {})
    action.onMessage((m, { peerId }) => match.receive(m, peerId))
    channel.onPeerJoin(({ peerId }) => match.peerJoined(peerId))
    channel.onPeerLeave(({ peerId }) => match.peerLeft(peerId))
  }

  const rejoin = async () => {
    const old = channel
    channel = null
    post = null
    await old?.leave().catch(() => {})
    if (!closed && !channel) join()
  }

  // Phones cut the connection when switching apps: on return, look for the rival again.
  let hiddenAt = 0
  const onVisibility = () => {
    if (document.hidden) hiddenAt = Date.now()
    else if (!match.peers.size && Date.now() - hiddenAt > 4000) void rejoin()
  }
  const onOnline = () => void (match.peers.size || rejoin())
  document.addEventListener('visibilitychange', onVisibility)
  addEventListener('online', onOnline)
  join()

  return {
    get state() {
      return state
    },
    onChange(f) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    play: (n) => match.play(n),
    giveUp: () => match.giveUp(),
    rematch: (n) => void match.rematch(n),
    leave() {
      closed = true
      listeners.clear()
      document.removeEventListener('visibilitychange', onVisibility)
      removeEventListener('online', onOnline)
      void channel?.leave().catch(() => {})
      channel = null
    },
  }
}
