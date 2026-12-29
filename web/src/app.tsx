import { Component, type ComponentChildren, type FunctionComponent } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { Announcer } from './components/announcer'
import { Heading } from './components/common'
import { t, useLanguage } from './i18n'
import { useRoute } from './routes'
import { HintsProvider } from './screens/board'
import { Daily } from './screens/daily'
import { Home } from './screens/home'
import { HowToPlay } from './screens/how'
import { LinkScreen, OpenLink, ViewChallenge } from './screens/link'
import { MachineScreen } from './screens/machine'
import { PairScreen } from './screens/pair'
import { Settings } from './screens/settings'
import { Solo } from './screens/solo'
import { StatsScreen } from './screens/stats'

const SERVER = !!import.meta.env.VITE_SERVER

type LiveScreen = FunctionComponent<{ code?: string | undefined }>

/** Live mode is only downloaded when somebody opens it. */
const loadLive: () => Promise<LiveScreen> = SERVER
  ? () =>
      import('./screens/live-server').then(
        (m) =>
          ({ code }) =>
            code ? <m.ServerRoom key={code} id={Number(code)} /> : <m.ServerLobby />,
      )
  : () =>
      import('./screens/live').then(
        (m) =>
          ({ code }) =>
            code ? <m.RoomScreen key={code} code={code} /> : <m.Lobby />,
      )

function Live({ code }: { code?: string | undefined }) {
  const [Screen, setScreen] = useState<LiveScreen | 'failed' | null>(null)
  useEffect(() => {
    loadLive().then(
      (x) => setScreen(() => x),
      () => setScreen('failed'),
    )
  }, [])
  if (Screen && Screen !== 'failed') return <Screen code={code} />
  return (
    <main class="page">
      <Heading title={t.live.title} />
      {Screen === 'failed' ? (
        <>
          <p role="alert">{t.live.failed}</p>
          <button type="button" class="button primary" onClick={() => location.reload()}>
            {t.common.reload}
          </button>
        </>
      ) : (
        <p role="status">{t.common.loading}</p>
      )}
    </main>
  )
}

function Screen() {
  const [a, b] = useRoute()
  switch (a) {
    case 'solo':
      return <Solo />
    case 'daily':
      return <Daily />
    case 'machine':
      return <MachineScreen />
    case 'pair':
      return <PairScreen />
    case 'link':
      return <LinkScreen />
    case 'r':
      return <OpenLink key={b} code={b ?? ''} />
    case 'challenge':
      return <ViewChallenge key={b} id={b ?? ''} />
    case 'live':
      return <Live code={b} />
    case 'stats':
      return <StatsScreen />
    case 'how':
      return <HowToPlay part={b} />
    case 'settings':
      return <Settings />
    default:
      return <Home />
  }
}

class SafetyNet extends Component<{ children: ComponentChildren }, { failed: boolean }> {
  override state = { failed: false }
  static override getDerivedStateFromError = () => ({ failed: true })
  override componentDidCatch(e: unknown) {
    console.error(e)
  }
  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <main class="page">
        <h1>{t.crash.title}</h1>
        <p>{t.crash.help}</p>
        <button type="button" class="button primary" onClick={() => location.assign(location.href.split('#')[0]!)}>
          {t.common.reload}
        </button>
      </main>
    )
  }
}

export function App() {
  useLanguage()
  return (
    <SafetyNet>
      <HintsProvider>
        <Screen />
        <Announcer />
      </HintsProvider>
    </SafetyNet>
  )
}
