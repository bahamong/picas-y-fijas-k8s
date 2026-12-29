import { useEffect, useMemo, useState } from 'preact/hooks'
import { Heading, PickNumber } from '../components/common'
import { t } from '../i18n'
import { createGame, joinGame, openGames, openServer, passFor, podName } from '../live/server'
import { go } from '../routes'
import { LiveGame } from './live'

const messageOf = (e: unknown) => (e instanceof Error ? e.message : t.server.unknown)

/** Live games when the Python server delivers the page. */
export function ServerLobby() {
  const [list, setList] = useState<{ id: number; creador: string }[] | null>(null)
  const [pod, setPod] = useState('')
  const [chosen, setChosen] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let gone = false
    const look = async () => {
      clearTimeout(timer)
      if (document.hidden) return
      try {
        const games = await openGames()
        if (gone) return
        setList(games)
      } catch (e) {
        if (!gone) setError(messageOf(e))
      }
      if (!gone) timer = setTimeout(look, 3000)
    }
    void look()
    void podName().then(setPod, () => {})
    document.addEventListener('visibilitychange', look)
    return () => {
      gone = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])

  const rival = list?.find((g) => g.id === chosen)?.creador
  return (
    <main class="page">
      <Heading title={t.live.title} />
      <h2>{t.server.open}</h2>
      {list?.length ? (
        <ul class="open-games">
          {list.map((g) => (
            <li key={g.id}>
              <span>
                {g.creador} <small>{t.server.gameNumber(g.id)}</small>
              </span>
              <button type="button" class="button secondary" aria-pressed={chosen === g.id} onClick={() => setChosen(chosen === g.id ? null : g.id)}>
                {chosen === g.id ? t.server.chosen : t.home.play}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>{list ? t.server.none : t.server.searching}</p>
      )}
      <h2>{rival ? t.server.playAgainst(rival) : t.live.createTitle}</h2>
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      <PickNumber
        size={4}
        withName
        help={t.link.toGuess}
        action={rival ? t.live.join : t.live.create}
        onReady={async (number, name) => {
          setError(null)
          try {
            const pass = await (chosen !== null && rival ? joinGame(chosen, name, number) : createGame(name, number))
            go('live/' + pass.id)
          } catch (e) {
            setChosen(null)
            setError(messageOf(e))
          }
        }}
      />
      {pod && <p class="help">{t.server.answeredBy(pod)}</p>}
    </main>
  )
}

export function ServerRoom({ id }: { id: number }) {
  const pass = useMemo(() => passFor(id), [id])
  const session = useMemo(() => (pass ? openServer(pass) : null), [pass])
  useEffect(() => () => session?.leave(), [session])
  if (!session)
    return (
      <main class="page">
        <Heading title={t.server.notYours} />
        <p>{t.server.notYoursHelp}</p>
        <a class="button primary" href="#/live">
          {t.server.seeOpen}
        </a>
      </main>
    )
  return <LiveGame session={session} id={'s' + id} />
}
