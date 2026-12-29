import { defineConfig, devices } from '@playwright/test'

const RELAY = 'ws://localhost:4180'
const site = 'http://localhost:4173/'
const desktop = { viewport: { width: 1280, height: 800 } }

export default defineConfig({
  testDir: 'e2e',
  timeout: 40_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { locale: 'en-US', timezoneId: 'America/Bogota', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', testMatch: 'game.spec.ts', use: { ...devices['Pixel 5'], baseURL: site } },
    { name: 'desktop', testMatch: 'game.spec.ts', use: { ...desktop, baseURL: site } },
    { name: 'general', testMatch: ['live.spec.ts', 'quality.spec.ts', 'language.spec.ts'], use: { ...devices['Pixel 5'], baseURL: site } },
    { name: 'server', testMatch: 'server.spec.ts', use: { ...devices['Pixel 5'], baseURL: 'http://localhost:8010/' } },
  ],
  webServer: [
    { command: 'node tools/relay.mjs 4180', port: 4180, reuseExistingServer: false },
    {
      command: 'npx vite build --logLevel warn --outDir dist-e2e && node tools/prerender.mjs dist-e2e && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
      port: 4173,
      env: { VITE_RELAYS: RELAY },
      reuseExistingServer: false,
    },
    ...(process.env.NO_SERVER
      ? []
      : [{ command: `npm run build:server && ${process.env.PYTHON ?? 'python3'} -m uvicorn app.main:app --app-dir ../server --port 8010`, port: 8010, reuseExistingServer: false }]),
  ],
})
