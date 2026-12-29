import { useEffect, useMemo, useState } from 'preact/hooks'
import { dateOf } from '../game/daily'
import { cleanName, decode, encode, newId, type Message } from '../game/link'
import { tryNumber, type Size } from '../game/number'
import { useName, useStored } from '../data/hooks'
import { addStat } from '../data/stats'
import {
  CHALLENGES_KEY,
  isChallengeList,
  isDone,
  keepValid,
  myCount,
  newChallenge,
  outcome,
  put,
  receive,
  stepOf,
  type Challenge,
} from '../data/challenges'
import { Circled, Confirm, Heading, MyNumber, PickNumber, Share, SizeChoices } from '../components/common'
import { formatDay, t } from '../i18n'
import { addressOf, go, replaceWith } from '../routes'
import { announceGuess } from './solo'
import { Board } from './board'

function useChallenges(): [Challenge[], (c: Challenge) => void, (id: string) => void] {
  const [list, setList] = useStored(CHALLENGES_KEY, isChallengeList, () => [])
  const valid = useMemo(() => keepValid(list), [list])
  return [valid, (c) => setList(put(valid, c)), (id) => setList(valid.filter((x) => x.id !== id))]
}

export function LinkScreen() {
  const [challenges, save, remove] = useChallenges()
  const [size, setSize] = useState<Size>(4)
  return (
    <main class="page">
      <Heading title={t.link.title} />
      <ol class="steps">
        {t.link.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <PickNumber
        key={size}
        size={size}
        withName
        help={t.link.toGuess}
        action={t.link.create}
        onReady={(number) => {
          const c = newChallenge(newId(), number)
          save(c)
          go('challenge/' + c.id)
        }}
      >
        <div class="settings-row">
          <SizeChoices value={size} onChange={setSize} />
        </div>
      </PickNumber>
      {challenges.length > 0 && (
        <section class="challenge-list">
          <h2>{t.link.yours}</h2>
          <ul>
            {challenges.map((c) => (
              <li key={c.id}>
                <a href={'#/challenge/' + c.id}>
                  <strong>{c.rival ?? t.link.noReply}</strong>
                  <span>
                    {t.link.status[stepOf(c)]}, {formatDay(c.t)}
                  </span>
                </a>
                <Confirm text={t.link.delete} question={t.link.sureDelete} onConfirm={() => remove(c.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

/** Somebody arrives with a link: the challenge is saved and shown. */
export function OpenLink({ code }: { code: string }) {
  const [challenges, save] = useChallenges()
  const m = useMemo(() => decode(code), [code])
  useEffect(() => {
    if (!m) return
    save(receive(challenges, m))
    replaceWith('challenge/' + m.id)
  }, [m])
  if (m) return null
  return (
    <main class="page">
      <Heading title={t.link.broken} />
      <p>{t.link.brokenHelp}</p>
      <a class="button primary" href="#/link">
        {t.link.createNew}
      </a>
    </main>
  )
}

function Send({ message, text }: { message: Message; text: string }) {
  const url = useMemo(() => addressOf('r/' + encode(message)), [JSON.stringify(message)])
  return <Share text={text} url={url} />
}

export function ViewChallenge({ id }: { id: string }) {
  const [challenges, save] = useChallenges()
  const [name] = useName()
  const c = challenges.find((x) => x.id === id)
  if (!c)
    return (
      <main class="page">
        <Heading title={t.link.notFound} />
        <p>{t.link.notFoundHelp}</p>
        <a class="button primary" href="#/link">
          {t.link.goToMine}
        </a>
      </main>
    )

  const me = cleanName(name) || t.common.someone
  const rival = c.rival ?? t.link.otherPerson
  const step = stepOf(c)

  if (step === 'send')
    return (
      <main class="page">
        <Heading title={t.link.ready} />
        <section class="pick">
          <MyNumber n={c.myNumber!} />
          <Send text={t.link.invite(me, c.myNumber!.length)} message={{ type: 'challenge', id, name: me, number: c.myNumber! }} />
          <p>{t.link.whenBack}</p>
          <p class="help">{t.link.warning}</p>
        </section>
      </main>
    )

  if (step === 'result' && !c.theirNumber)
    return (
      <main class="page">
        <Heading title={t.link.with(rival)} />
        <section class="final">
          <Balance c={c} rival={rival} me={me} />
        </section>
      </main>
    )
  const size = c.theirNumber!.length as Size
  const over = isDone(c)
  const record = (won: boolean, count: number) => addStat({ mode: 'link', size, count, won, date: dateOf(new Date()) })

  return (
    <main class="page">
      <Heading title={t.link.from(rival)} />
      {!over && (
        <p class="help subtitle">
          {c.theirCount === null ? t.link.goal(rival) : c.theirCount ? t.link.theyGotIt(rival, c.theirCount) : t.link.theyGaveUp(rival)}
        </p>
      )}
      <Board
        size={size}
        guesses={c.guesses}
        notes={c.notes}
        over={over}
        onNotes={(notes) => save({ ...c, notes })}
        onGuess={(n) => {
          const g = tryNumber(c.theirNumber!, n)
          save({ ...c, guesses: [...c.guesses, g] })
          announceGuess(g, size)
          if (g.bulls === size) record(true, c.guesses.length + 1)
        }}
        foot={
          <Confirm
            text={t.common.giveUp}
            question={t.common.sureShow}
            onConfirm={() => {
              save({ ...c, gaveUp: true })
              record(false, c.guesses.length)
            }}
          />
        }
        final={
          <section class="final">
            <h2>{c.gaveUp ? t.common.itWas : t.common.gotIt}</h2>
            <Circled n={c.theirNumber!} solved={!c.gaveUp} />
            {!c.gaveUp && <p>{t.common.inGuesses(c.guesses.length)}</p>}
            {step === 'return' && (
              <PickNumber size={size} withName help={t.link.nowChoose(rival)} action={t.link.sendBack} onReady={(myNumber) => save({ ...c, myNumber })} />
            )}
            {step === 'wait' && (
              <>
                <MyNumber n={c.myNumber!} />
                <p>{t.link.sendTo(rival)}</p>
                <Send
                  text={c.gaveUp ? t.link.returnGaveUp(me) : t.link.returnGotIt(me, c.guesses.length)}
                  message={{ type: 'return', id, name: me, number: c.myNumber!, theirs: myCount(c) }}
                />
                <p class="help">{t.link.warning}</p>
              </>
            )}
            {step === 'result' && <Balance c={c} rival={rival} me={me} />}
          </section>
        }
      />
    </main>
  )
}

function Balance({ c, rival, me }: { c: Challenge; rival: string; me: string }) {
  const who = outcome(c)
  const played = !!c.theirNumber
  const mine = myCount(c)
  return (
    <div class="balance">
      <h2>{!played ? t.link.over : who === -1 ? t.link.youWon : who === 1 ? t.common.won(rival) : t.link.tie}</h2>
      <dl>
        {played && (
          <div>
            <dt>{t.common.you}</dt>
            <dd>{mine ? t.words.guesses(mine) : t.link.youGaveUp}</dd>
          </div>
        )}
        <div>
          <dt>{rival}</dt>
          <dd>{c.theirCount ? t.words.guesses(c.theirCount) : t.link.gaveUp}</dd>
        </div>
      </dl>
      {c.mine && played && (
        <Send
          text={who === -1 ? t.link.finalWon(me) : who === 1 ? t.link.finalLost : t.link.finalTie}
          message={{ type: 'final', id: c.id, name: me, theirs: mine, yours: c.theirCount! }}
        />
      )}
      <a class="link" href="#/link">
        {t.link.another}
      </a>
    </div>
  )
}
