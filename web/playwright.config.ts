import { defineConfig, devices } from '@playwright/test'

const RELEVO = 'ws://localhost:4180'

export default defineConfig({
  testDir: 'e2e',
  timeout: 40_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { locale: 'es-CO', timezoneId: 'America/Bogota', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'celular', testMatch: 'juego.spec.ts', use: { ...devices['Pixel 5'], baseURL: 'http://localhost:4173/' } },
    { name: 'computador', testMatch: 'juego.spec.ts', use: { viewport: { width: 1280, height: 800 }, baseURL: 'http://localhost:4173/' } },
    { name: 'general', testMatch: ['vivo.spec.ts', 'calidad.spec.ts'], use: { ...devices['Pixel 5'], baseURL: 'http://localhost:4173/' } },
    { name: 'servidor', testMatch: 'servidor.spec.ts', use: { ...devices['Pixel 5'], baseURL: 'http://localhost:8010/' } },
  ],
  webServer: [
    { command: 'node herramientas/relevo.mjs 4180', port: 4180, reuseExistingServer: false },
    { command: 'npx vite build --logLevel warn --outDir dist-pruebas && node herramientas/portada.mjs dist-pruebas && npx vite preview --outDir dist-pruebas --port 4173 --strictPort', port: 4173, env: { VITE_RELEVOS: RELEVO }, reuseExistingServer: false },
    ...(process.env.SIN_SERVIDOR
      ? []
      : [{ command: `npm run build:servidor && ${process.env.PYTHON ?? 'python3'} -m uvicorn app.main:app --app-dir ../servidor --port 8010`, port: 8010, reuseExistingServer: false }]),
  ],
})
