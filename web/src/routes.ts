import { useEffect, useState } from 'preact/hooks'

/** Addresses from the first version, in Spanish. Links already shared keep working. */
const OLD: Record<string, string> = {
  dia: 'daily',
  maquina: 'machine',
  pareja: 'pair',
  enlace: 'link',
  reto: 'challenge',
  vivo: 'live',
  marcas: 'stats',
  como: 'how',
  datos: 'data',
}

const readRoute = () =>
  location.hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    // The second part can be somebody's code: only the "how to play" section has a name of its own.
    .map((x, i, all) => (i === 0 || all[0] === 'como' ? (OLD[x] ?? x) : x))

/** Navigation with the address fragment: it works on any host and none of it reaches the server. */
export function useRoute(): string[] {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onChange = () => {
      setRoute(readRoute())
      scrollTo(0, 0)
    }
    addEventListener('hashchange', onChange)
    return () => removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export const go = (route: string) => void (location.hash = '#/' + route)
export const replaceWith = (route: string) => location.replace('#/' + route)
export const addressOf = (route: string) => location.href.split('#')[0] + '#/' + route
