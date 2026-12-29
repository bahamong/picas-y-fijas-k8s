import type { ComponentChildren } from 'preact'
import { useEffect, useId, useRef, useState } from 'preact/hooks'
import { randomNumber, SIZES, type Size } from '../game/number'
import { cleanName, NAME_MAX } from '../game/link'
import { useName } from '../data/hooks'
import { t } from '../i18n'
import { announce } from './announcer'
import { useEntry } from './entry'
import { Digits, EntryLine } from './notebook'
import { Keypad } from './keypad'

export function Heading({ title, children }: { title: string; children?: ComponentChildren }) {
  const full = `${title} | ${t.game}`
  useEffect(() => {
    document.title = full
  }, [full])
  return (
    <header class="heading">
      <a class="back" href="#/" aria-label={t.common.back}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M20 12.3C15 11.6 9 11.8 4.5 12.2M10.5 5.5C8.8 8 6.5 10.5 4.3 12.2c2.4 1.7 4.8 4 6.5 6.6" />
        </svg>
      </a>
      <h1>{title}</h1>
      {children}
    </header>
  )
}

export function Choices<T extends string | number>({
  title,
  value,
  options,
  onChange,
}: {
  title: string
  value: T
  /** Value, text and, for a text in another language, which one it is. */
  options: readonly (readonly [T, string, string?])[]
  onChange: (x: T) => void
}) {
  const name = useId()
  return (
    <fieldset class={options.length > 3 ? 'choices long' : 'choices'}>
      <legend>{title}</legend>
      {options.map(([v, text, lang]) => (
        <label key={v}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
          <span lang={lang}>{text}</span>
        </label>
      ))}
    </fieldset>
  )
}

export const SizeChoices = (p: { value: Size; onChange: (s: Size) => void }) => (
  <Choices title={t.common.digits} options={SIZES.map((s) => [s, String(s)] as const)} {...p} />
)

export function NameField({ label = t.common.yourName, value, onChange, error }: { label?: string; value: string; onChange: (x: string) => void; error?: string | null }) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (error) field.current?.focus()
  }, [error])
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <input
        ref={field}
        id={id}
        value={value}
        maxLength={NAME_MAX}
        autocomplete="off"
        enterkeyhint="done"
        aria-invalid={!!error}
        aria-describedby={error ? id + 'e' : undefined}
        onInput={(e) => onChange(e.currentTarget.value)}
      />
      {error && (
        <p class="error" id={id + 'e'}>
          {error}
        </p>
      )}
    </div>
  )
}

interface PickProps {
  size: Size
  help: string
  action: string
  /** Also asks for the name and remembers it. */
  withName?: boolean
  onReady: (number: string, name: string) => void
  children?: ComponentChildren
}

/** Form to choose your own secret number. */
export function PickNumber({ size, help, action, withName, onReady, children }: PickProps) {
  const [name, setName] = useName()
  const [error, setError] = useState<string | null>(null)
  const entry = useEntry(size, {
    onSubmit(n) {
      const clean = cleanName(name)
      if (withName && !clean) {
        setError(t.common.nameMissing)
        return
      }
      entry.clear()
      onReady(n, clean)
    },
  })
  return (
    <div class="pick">
      {children}
      {withName && (
        <NameField
          value={name}
          error={error}
          onChange={(x) => {
            setError(null)
            setName(x)
          }}
        />
      )}
      <p class="help">{help}</p>
      <EntryLine entry={entry} label={t.common.yourSecret} />
      <Keypad
        entry={entry}
        action={action}
        extra={
          <button type="button" class="button secondary" onClick={() => entry.fill(randomNumber(size))}>
            {t.common.random}
          </button>
        }
      />
    </div>
  )
}

export function MyNumber({ n }: { n: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <button type="button" class="my-number" aria-expanded={visible} onClick={() => setVisible(!visible)}>
      <span>{t.common.myNumber}</span> {visible ? <Digits n={n} /> : <span class="covered">{t.common.tapToSee}</span>}
    </button>
  )
}

/** Button that asks for confirmation right where it is. */
export function Confirm({ text, question, onConfirm }: { text: string; question: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 5000)
    return () => clearTimeout(timer)
  }, [asking])
  return (
    <button
      type="button"
      class={asking ? 'link danger' : 'link'}
      onClick={() => {
        if (asking) onConfirm()
        setAsking(!asking)
      }}
    >
      {asking ? question : text}
    </button>
  )
}

/** The teacher's red circle around the right answer. */
export function Circled({ n, solved }: { n: string; solved: boolean }) {
  return (
    <p class={solved ? 'circled solved' : 'circled'} data-size={n.length}>
      <Digits n={n} />
      {solved && (
        <svg viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength="1" d="M150 9C96-3 18 8 7 38c-9 27 58 38 104 34 50-4 88-20 82-42C187 9 118 2 62 13" />
        </svg>
      )}
    </p>
  )
}

export function Share({ text, url }: { text: string; url: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const all = text.includes(url) ? text : `${text}\n${url}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(all)
      setCopied('yes')
      announce(t.common.copied)
    } catch {
      setCopied('no')
    }
  }
  return (
    <div class="share">
      <div class="row">
        <a class="button primary" href={`https://wa.me/?text=${encodeURIComponent(all)}`} target="_blank" rel="noopener noreferrer">
          {t.common.whatsapp}
        </a>
        <button type="button" class="button secondary" onClick={copy}>
          {copied === 'yes' ? t.common.copied : t.common.copy}
        </button>
        {'share' in navigator && (
          <button type="button" class="button secondary" onClick={() => void navigator.share({ title: t.game, text: all }).catch(() => {})}>
            {t.common.more}
          </button>
        )}
      </div>
      {copied === 'no' && (
        <label class="field">
          {t.common.cannotCopy}
          <textarea readOnly rows={3} value={all} onFocus={(e) => e.currentTarget.select()} />
        </label>
      )}
    </div>
  )
}

/** Text with parts in **bold**. */
export const Rich = ({ text }: { text: string }) => <>{text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</>
