import { useEffect, useState } from 'preact/hooks'

let say: (t: string) => void = () => {}

/** Tells something to people using a screen reader. */
export const announce = (text: string) => say(text)

export function Announcer() {
  const [text, setText] = useState('')
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    say = (t) => {
      setText('')
      clearTimeout(timer)
      timer = setTimeout(() => setText(t), 60)
    }
    return () => clearTimeout(timer)
  }, [])
  return (
    <div class="sr-only" role="status" aria-live="polite">
      {text}
    </div>
  )
}
