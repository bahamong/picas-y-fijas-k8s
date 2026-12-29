// Fails if the site goes over its size limits. Measures what really travels: compressed with gzip.
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const LIMITS = { 'Initial JavaScript': 33, 'Complete first load': 85, 'Live mode (separate)': 70 }
const size = (f) => {
  const b = readFileSync('dist/' + f)
  return /\.(woff2|png)$/.test(f) ? b.length : gzipSync(b).length
}
const files = readdirSync('dist/assets').map((f) => 'assets/' + f)
const sum = (pattern) => files.filter((f) => pattern.test(f)).reduce((s, f) => s + size(f), 0)
const js = sum(/index-.*\.js$/)
const measured = {
  'Initial JavaScript': js,
  'Complete first load': js + size('index.html') + sum(/\.woff2$/),
  'Live mode (separate)': sum(/(live|direct)-.*\.js$/),
}
let failed = false
for (const [name, limit] of Object.entries(LIMITS)) {
  const kb = measured[name] / 1000
  if (kb === 0) throw new Error('Nothing found to measure in: ' + name)
  const ok = kb <= limit
  failed ||= !ok
  console.log(`${ok ? 'ok  ' : 'OVER'} ${name}: ${kb.toFixed(1)} KB of ${limit} KB`)
}
if (failed) process.exit(1)
