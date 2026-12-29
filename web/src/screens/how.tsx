import { useEffect, useRef } from 'preact/hooks'
import { score } from '../game/number'
import { Heading, Rich } from '../components/common'
import { Digits, ScoreMarks } from '../components/notebook'
import { t } from '../i18n'

const SECRET = '8310'
/** They go with t.how.examples, in the same order. */
const EXAMPLES = ['3815', '2679', '8310']

export function HowToPlay({ part }: { part?: string | undefined }) {
  const data = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (part === 'data') data.current?.scrollIntoView()
  }, [part])
  return (
    <main class="page reading">
      <Heading title={t.how.title} />
      <p>
        <Rich text={t.how.intro} />
      </p>
      <ul class="legend">
        <li>
          <ScoreMarks bulls={1} cows={0} />
          <span>
            <Rich text={t.how.bull} />
          </span>
        </li>
        <li>
          <ScoreMarks bulls={0} cows={1} />
          <span>
            <Rich text={t.how.cow} />
          </span>
        </li>
      </ul>
      <p>{t.how.order}</p>

      <h2>{t.how.example}</h2>
      <p>
        <Rich text={t.how.exampleIntro} />
      </p>
      <ol class="examples">
        {EXAMPLES.map((n, i) => (
          <li key={n}>
            <div class="line">
              <Digits n={n} />
              <ScoreMarks {...score(SECRET, n)} />
            </div>
            <p>{t.how.examples[i]}</p>
          </li>
        ))}
      </ol>

      <h2>{t.how.faster}</h2>
      <ul>
        {t.how.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>

      <h2>{t.how.keyboard}</h2>
      <p>{t.how.keyboardHelp}</p>

      <h2 ref={data} id="data">
        {t.how.data}
      </h2>
      <p>
        {t.how.dataBefore}
        <a href="#/stats">{t.stats.title}</a>.
      </p>
      {import.meta.env.VITE_SERVER ? (
        <p>{t.how.dataServer}</p>
      ) : (
        <>
          <p>
            <Rich text={t.how.dataLink} />
          </p>
          <p>
            <Rich text={t.how.dataLive} />
          </p>
          <p>{t.how.dataHost}</p>
        </>
      )}
      <p>{t.how.offline}</p>
    </main>
  )
}
