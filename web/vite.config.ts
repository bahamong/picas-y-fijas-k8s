import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import preact from '@preact/preset-vite'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Security policy: only what comes with the site can run or load. */
function securityPolicy(relays?: string): Plugin {
  return {
    name: 'security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`)
        const rules = [
          "default-src 'self'",
          `script-src 'self' ${hashes.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          `connect-src 'self' wss: ${relays?.replaceAll(',', ' ') ?? ''}`.trim(),
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ]
        return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${rules.join('; ')}" />`)
      },
    },
  }
}

/** Writes the service worker with the exact list of files of this version. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, files) {
      const list = Object.keys(files).filter((f) => f !== 'index.html' && !/direct|\.map$/.test(f))
      const version = createHash('sha256').update(JSON.stringify(Object.entries(files).map(([f, a]) => [f, a.type === 'chunk' ? a.code : a.source.length]))).digest('hex').slice(0, 10)
      const fixed = ['./', './icon.svg', './manifest.en.webmanifest', './manifest.es.webmanifest']
      const code = readFileSync('sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace("'__FILES__'", [...fixed, ...list.map((f) => './' + f)].map((f) => JSON.stringify(f)).join(', '))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: code })
    },
  }
}

const SITE = 'https://bahamong.github.io/picas-y-fijas-k8s/'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const server = !!env.VITE_SERVER
  return {
    base: './',
    // Like GitHub Pages: a missing file answers 404, not the home page.
    appType: 'mpa',
    plugins: [
      preact(),
      securityPolicy(env.VITE_RELAYS),
      ...(server ? [] : [offline()]),
      {
        name: 'head',
        transformIndexHtml(html, ctx) {
          const fonts = Object.keys(ctx.bundle ?? {})
            .filter((f) => f.endsWith('.woff2'))
            .map((f) => `<link rel="preload" href="./${f}" as="font" type="font/woff2" crossorigin />\n    `)
          return html
            .replace('<link rel="icon"', fonts.join('') + '<link rel="icon"')
            .replace('<!--image-->', server ? '' : `<meta property="og:image" content="${SITE}share.png" />\n    <meta property="og:url" content="${SITE}" />`)
        },
      },
    ],
    // A single stylesheet: it goes inside the HTML (tools/prerender.mjs) and nothing requests it separately.
    build: { target: 'es2022', assetsInlineLimit: 0, cssCodeSplit: false, modulePreload: { polyfill: false } },
    worker: { format: 'es' },
    server: server ? { proxy: { '^/(login|juego|salud)': 'http://localhost:8000' } } : {},
    test: { include: ['tests/**/*.test.ts'] },
  }
})
