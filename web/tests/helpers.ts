/** Stand-in for the browser's localStorage, which also allows listing its keys. */
export function fakeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial }
  const methods = {
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
  }
  for (const m of Object.keys(methods)) Object.defineProperty(data, m, { value: methods[m as keyof typeof methods], enumerable: false })
  return data
}

/** Repeatable randomness, so a test always gives the same result. */
export function dice(seed: number) {
  let s = seed
  return (max: number) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff
    return Math.floor((s / 0x80000000) * max)
  }
}
