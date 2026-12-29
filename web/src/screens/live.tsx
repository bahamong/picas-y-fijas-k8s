import { useEffect, useState } from 'preact/hooks'
import { dateOf } from '../game/daily'
import { isNotes, markDigit, NO_NOTES } from '../game/notes'
import type { Score, Size } from '../game/number'
import { useStored } from '../data/hooks'
import { addStat } from '../data/stats'
import { isText, read, write } from '../data/storage'
import { announce } from '../components/announcer'
import { Circled, Confirm, Heading, MyNumber, PickNumber, Share, SizeChoices } from '../components/common'
import { useEntry } from '../components/entry'
import { Keypad } from '../components/keypad'
import { scoreInWords, spell, t } from '../i18n'
import { newRoom, readRoom } from '../live/room'
import type { LiveState, Session } from '../live/types'
import { addressOf, go } from '../routes'
import { DuelTable } from './duel-table'

type Player = { name: string; number: string; size: Size }

/** What was just typed, on its way to the room. */
let entering: (Player & { room: string }) | null = null

export function Lobby() {
  const [size, setSize] = useState<Size>(4)
  const [code, setCode] = useState('')
  const [bad, setBad] = useState(false)
  return (
    <main class="page">
      <Heading title={t.live.title} />
      <p class="help subtitle">{t.live.about}</p>
      <form
        class="code-form"
        onSubmit={(e) => {
          e.preventDefault()
          const r = readRoom(code)
          if (r) go('live/' + r.room)
          else setBad(true)
        }}
      >
        <div class="field">
          <label for="code">{t.live.haveCode}</label>
          <div class="row">
            <input
              id="code"
              value={code}
              maxLength={10}
              autocomplete="off"
              autocapitalize="characters"
              spellcheck={false}
              aria-invalid={bad}
              aria-describedby={bad ? 'code-e' : undefined}
              onInput={(e) => {
                setBad(false)
                setCode(e.currentTarget.value.toUpperCase())
              }}
            />
            <button class="button secondary">{t.live.join}</button>
          </div>
          {bad && (
            <p class="error" id="code-e">
              {t.live.badCode}
            </p>
          )}
        </div>
      </form>
      <h2>{t.live.createTitle}</h2>
      <PickNumber
        key={size}
        size={size}
        withName
        help={t.link.toGuess}
        action={t.live.create}
        onReady={(number, name) => {
          const room = newRoom(size)
          entering = { room, name, number, size }
          write('live:created', room)
          go('live/' + room)
        }}
      >
        <div class="settings-row">
          <SizeChoices value={size} onChange={setSize} />
        </div>
      </PickNumber>
      <Privacy />
    </main>
  )
}

const Privacy = () => (
  <details class="note">
    <summary>{t.live.privacyTitle}</summary>
    <p>{t.live.privacy}</p>
  </details>
)

export function RoomScreen({ code }: { code: string }) {
  const r = readRoom(code)
  const [session, setSession] = useState<Session | null | 'loading' | 'failed'>('loading')

  const open = async (player: Player | null) => {
    setSession('loading')
    try {
      const { openDirect } = await import('../live/direct')
      return await openDirect(r!.room, player)
    } catch {
      return 'failed' as const
    }
  }

  useEffect(() => {
    if (!r) return
    let current: Session | null | 'failed' = null
    let gone = false
    const player = entering?.room === r.room ? entering : null
    entering = null
    void open(player).then((x) => {
      current = x
      if (gone) typeof x === 'object' && x?.leave()
      else setSession(x)
    })
    return () => {
      gone = true
      if (current && current !== 'failed') current.leave()
    }
  }, [code])
  // A session opened from the form of whoever arrives is also closed on leaving.
  useEffect(
    () => () => {
      if (session && typeof session === 'object') session.leave()
    },
    [session],
  )

  if (!r)
    return (
      <main class="page">
        <Heading title={t.live.wrongCode} />
        <p>
          {t.live.badCode}
          {t.live.checkCode}
        </p>
        <a class="button primary" href="#/live">
          {t.live.otherCode}
        </a>
      </main>
    )
  if (session === 'loading')
    return (
      <main class="page">
        <Heading title={t.live.title} />
        <p role="status">{t.live.preparing}</p>
      </main>
    )
  if (session === 'failed')
    return (
      <main class="page">
        <Heading title={t.live.title} />
        <p role="alert">
          {t.live.cannotLoad}
          {navigator.onLine ? t.live.newVersion : t.live.needsInternet}
        </p>
        <button type="button" class="button primary" onClick={() => location.reload()}>
          {t.common.reload}
        </button>
      </main>
    )
  if (!session)
    return (
      <main class="page">
        <Heading title={t.live.invited} />
        <PickNumber
          size={r.size}
          withName
          help={t.live.chooseNumber(r.size)}
          action={t.live.join}
          onReady={(number, name) => void open({ name, number, size: r.size }).then(setSession)}
        />
        <Privacy />
      </main>
    )
  return <LiveGame session={session} id={r.room} invitation={read('live:created', isText) === r.room ? r.room : null} />
}

interface LiveGameProps {
  session: Session
  /** Identifies the game in what gets saved. */
  id: string
  /** Code to share, for whoever created the room. */
  invitation?: string | null
}

export function LiveGame({ session, id, invitation }: LiveGameProps) {
  const [s, setS] = useState<LiveState>(session.state)
  const [notes, setNotes] = useStored('live-notes:' + id, isNotes, () => NO_NOTES)
  const [slow, setSlow] = useState(false)
  const [choosing, setChoosing] = useState(false)
  useEffect(() => {
    setS(session.state)
    return session.onChange(() => setS(session.state))
  }, [session])

  const scored = s.mine.filter((g) => g.bulls !== undefined).length
  useEffect(() => {
    const g = s.mine.at(-1)
    if (g?.bulls !== undefined && s.phase === 'playing') announce(t.words.said(spell(g.n), scoreInWords(g as Score)))
  }, [scored])
  useEffect(() => {
    const g = s.theirs.at(-1)
    if (g && s.myTurn) announce(t.live.tried(s.rival ?? t.live.rival, spell(g.n)))
    if (s.myTurn && document.hidden) document.title = `${t.common.yourTurn} | ${t.game}`
  }, [s.theirs.length, s.myTurn])
  useEffect(() => {
    if (s.won === null) return
    const key = `${id}:${s.mine.map((g) => g.n).join()}:${s.theirs.map((g) => g.n).join()}`
    if (read('live-recorded', isText) === key) return
    write('live-recorded', key)
    if (s.mine.length) addStat({ mode: 'live', size: s.size, count: s.mine.length, won: s.won && !s.byGivingUp, date: dateOf(new Date()) })
    announce(s.won ? t.common.youWon : `${t.common.won(s.rival ?? t.live.rival)}.`)
  }, [s.won])
  useEffect(() => {
    if (s.connected) return setSlow(false)
    const timer = setTimeout(() => setSlow(true), 30_000)
    return () => clearTimeout(timer)
  }, [s.connected])

  const entry = useEntry(s.size, {
    active: s.myTurn,
    onSubmit(n) {
      if (!s.myTurn) return
      entry.clear()
      session.play(n)
    },
    onMark: (d) => setNotes(markDigit(notes, d)),
  })

  const trouble = slow && (
    <p class="network-note" role="status">
      {navigator.onLine ? (
        <>
          {t.live.slowBefore}
          <a href="#/link">{t.live.slowLink}</a>
          {t.live.slowAfter}
        </>
      ) : (
        t.live.offline
      )}
    </p>
  )

  if (s.problem)
    return (
      <main class="page">
        <Heading title={t.live.cannotJoin} />
        <p role="alert">{t.live[s.problem]}</p>
        <a class="button primary" href="#/live">
          {t.live.createOne}
        </a>
      </main>
    )

  if (s.phase === 'waiting')
    return (
      <main class="page">
        <Heading title={s.rival ? t.live.rematch : invitation ? t.live.inviteSomeone : t.live.joining} />
        <section class="pick">
          <MyNumber n={s.myNumber} />
          {invitation && !s.rival ? (
            <>
              <p>
                {t.live.code} <strong class="room-code">{invitation}</strong>
              </p>
              <Share text={t.live.inviteText(invitation)} url={addressOf('live/' + invitation)} />
              <p role="status">{t.live.waiting}</p>
            </>
          ) : (
            <p role="status">{s.rival ? t.live.waitingNumber(s.rival) : t.live.looking}</p>
          )}
          {trouble}
        </section>
      </main>
    )

  const over = s.phase === 'over'
  const rival = s.rival ?? t.live.rival
  return (
    <main class="page">
      <Heading title={t.live.against(rival)} />
      {!s.connected && !over && (
        <p class="network-note" role="status">
          {t.live.lost(rival)}
        </p>
      )}
      {!over && trouble}
      <DuelTable
        size={s.size}
        active={over ? null : s.myTurn ? 0 : 1}
        entry={s.myTurn ? entry : null}
        columns={[
          { name: null, guesses: s.mine },
          { name: rival, guesses: s.theirs, waiting: t.live.theirTurn },
        ]}
        above={
          <div class="settings-row">
            <MyNumber n={s.myNumber} />
          </div>
        }
      >
        {over ? (
          <section class="final">
            <h2>{s.won ? t.common.youWon : t.common.won(rival)}</h2>
            {s.rivalNumber && <Circled n={s.rivalNumber} solved={!!s.won && !s.byGivingUp} />}
            <p>
              {s.byGivingUp
                ? s.won
                  ? t.live.theyGaveUp(rival)
                  : t.live.youGaveUp
                : s.won
                  ? t.live.youGotIt(s.mine.length)
                  : t.live.theyGotIt(s.theirs.length)}
            </p>
            {s.honest === true && <p class="help">{t.live.checked(rival)}</p>}
            {s.honest === false && <p class="error">{t.live.cheated(rival)}</p>}
            {session.rematch &&
              (choosing ? (
                <PickNumber
                  size={s.size}
                  help={t.live.newNumber}
                  action={t.live.ready}
                  onReady={(n) => {
                    setChoosing(false)
                    setNotes(NO_NOTES)
                    session.rematch!(n)
                  }}
                />
              ) : (
                <>
                  {s.rivalWantsRematch && <p role="status">{t.live.wantsRematch(rival)}</p>}
                  <button type="button" class="button primary" onClick={() => setChoosing(true)}>
                    {s.rivalWantsRematch ? t.live.acceptRematch : t.live.askRematch}
                  </button>
                </>
              ))}
            <a class={session.rematch ? 'link' : 'button primary'} href={session.rematch ? '#/' : '#/live'}>
              {session.rematch ? t.common.back : t.live.playAnother}
            </a>
          </section>
        ) : (
          <>
            <p class="turn" role="status">
              {s.myTurn ? (
                <strong>{t.common.yourTurn}</strong>
              ) : (
                <>
                  {t.common.turnOf} <strong>{rival}</strong>
                </>
              )}
            </p>
            <div class="foot">
              <Confirm text={t.common.giveUp} question={t.common.sureGiveUp} onConfirm={() => session.giveUp()} />
            </div>
            <Keypad entry={entry} action={t.keypad.guess} notes={notes} onNotes={setNotes} />
          </>
        )}
      </DuelTable>
    </main>
  )
}
