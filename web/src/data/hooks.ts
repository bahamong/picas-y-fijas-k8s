import { useCallback, useEffect, useState } from 'preact/hooks'
import { isText, read, write } from './storage'

/** Everyone showing a given value, so they all change at once. */
const listeners = new Map<string, Set<(value: unknown) => void>>()

/** State that saves itself on every change, is shared between components and comes back on the next visit. */
export function useStored<T>(key: string, valid: (x: unknown) => x is T, initial: () => T): [T, (x: T) => void] {
  const [box, setBox] = useState(() => ({ key, value: read(key, valid) ?? initial() }))
  let current = box
  if (box.key !== key) {
    current = { key, value: read(key, valid) ?? initial() }
    setBox(current)
  }
  useEffect(() => {
    const list = listeners.get(key) ?? new Set()
    listeners.set(key, list)
    const hear = (value: unknown) => setBox({ key, value: value as T })
    list.add(hear)
    return () => void list.delete(hear)
  }, [key])
  const change = useCallback(
    (value: T) => {
      write(key, value)
      setBox({ key, value })
      listeners.get(key)?.forEach((f) => f(value))
    },
    [key],
  )
  return [current.value, change]
}

export const useName = () => useStored('name', isText, () => '')
const isBoolean = (x: unknown): x is boolean => typeof x === 'boolean'
export const useHints = () => useStored('hints', isBoolean, () => false)
