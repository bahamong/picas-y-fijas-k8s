import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import preact from '@preact/preset-vite'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Política de seguridad: solo se ejecuta y se carga lo que viene con el sitio. */
function politica(relevos?: string): Plugin {
  return {
    name: 'politica',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const huellas = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`)
        const reglas = [
          "default-src 'self'",
          `script-src 'self' ${huellas.join(' ')}`,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          `connect-src 'self' wss: ${relevos?.replaceAll(',', ' ') ?? ''}`.trim(),
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'none'",
        ]
        return html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${reglas.join('; ')}" />`)
      },
    },
  }
}

/** Escribe el service worker con la lista exacta de archivos de esta versión. */
function sinConexion(): Plugin {
  return {
    name: 'sin-conexion',
    apply: 'build',
    generateBundle(_, archivos) {
      const lista = Object.keys(archivos).filter((f) => f !== 'index.html' && !/directa|\.map$/.test(f))
      const version = createHash('sha256').update(JSON.stringify(Object.entries(archivos).map(([f, a]) => [f, a.type === 'chunk' ? a.code : a.source.length]))).digest('hex').slice(0, 10)
      const codigo = readFileSync('sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace("'__ARCHIVOS__'", ['./', './icono.svg', './manifest.webmanifest', ...lista.map((f) => './' + f)].map((f) => JSON.stringify(f)).join(', '))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: codigo })
    },
  }
}

const SITIO = 'https://bahamong.github.io/picas-y-fijas-k8s/'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const servidor = !!env.VITE_SERVIDOR
  return {
    base: './',
    // Como GitHub Pages: si falta un archivo responde 404, no la portada.
    appType: 'mpa',
    plugins: [
      preact(),
      politica(env.VITE_RELEVOS),
      ...(servidor ? [] : [sinConexion()]),
      {
        name: 'cabecera',
        transformIndexHtml(html, ctx) {
          const letras = Object.keys(ctx.bundle ?? {})
            .filter((f) => f.endsWith('.woff2'))
            .map((f) => `<link rel="preload" href="./${f}" as="font" type="font/woff2" crossorigin />\n    `)
          return html.replace('<link rel="icon"', letras.join('') + '<link rel="icon"').replace('<!--imagen-->', servidor ? '' : `<meta property="og:image" content="${SITIO}compartir.png" />\n    <meta property="og:url" content="${SITIO}" />`)
        },
      },
    ],
    // Una sola hoja de estilos: va dentro del HTML (herramientas/portada.mjs) y ninguna parte la pide aparte.
    build: { target: 'es2022', assetsInlineLimit: 0, cssCodeSplit: false, modulePreload: { polyfill: false } },
    worker: { format: 'es' },
    server: servidor ? { proxy: { '^/(login|juego|salud)': 'http://localhost:8000' } } : {},
    test: { include: ['pruebas/**/*.test.ts'] },
  }
})
