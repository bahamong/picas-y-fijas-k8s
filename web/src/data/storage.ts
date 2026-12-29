/**
 * Data saved on the player's own device. It never throws: if the browser refuses to save or the data
 * is damaged, the game carries on with whatever is in memory.
 */
export const PREFIX = 'pyf3:'
const fallback = new Map<string, string>()

/** false when the browser does not allow saving (private mode, full storage, blocked cookies). */
export let canStore = true

export function read<T>(key: string, valid: (x: unknown) => x is T): T | null {
  let text: string | null = fallback.get(key) ?? null
  if (text === null) {
    try {
      text = localStorage.getItem(PREFIX + key)
    } catch {
      canStore = false
    }
  }
  if (text === null) return null
  try {
    const value: unknown = JSON.parse(text)
    if (valid(value)) return value
  } catch {
    // Damaged data: discarded below.
  }
  forget(key)
  return null
}

export function write(key: string, value: unknown): void {
  const text = JSON.stringify(value)
  try {
    localStorage.setItem(PREFIX + key, text)
    fallback.delete(key)
  } catch {
    canStore = false
    fallback.set(key, text)
  }
}

export function forget(key: string): void {
  fallback.delete(key)
  try {
    localStorage.removeItem(PREFIX + key)
  } catch {
    canStore = false
  }
}

/** Preferences are plain text, not JSON, because the script in index.html reads them before anything loads. */
const PREFERENCES = ['theme', 'language']

export function setPreference(key: 'theme' | 'language', value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, value)
  } catch {
    // Not allowed to save: it applies to this visit only.
  }
}

/** Deletes games, stats and challenges. Theme and language stay. */
export function forgetAll(): void {
  fallback.clear()
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(PREFIX) && !PREFERENCES.includes(k.slice(PREFIX.length))) localStorage.removeItem(k)
  } catch {
    canStore = false
  }
}

export const isText = (x: unknown): x is string => typeof x === 'string'
