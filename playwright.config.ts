import { defineConfig, devices } from '@playwright/test'
import { loadE2eEnv } from './e2e/env'

// End-to-end (E2E) tests: a real browser clicks through the PRODUCTION build of FINNOTE
// (one origin, real CSP, secure cookies), which talks to the TEST database, never the dev one.
const env = loadE2eEnv()
const PORT = 3100
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './e2e',
  // One worker: all tests share one server and one database.
  workers: 1,
  fullyParallel: false,
  // Keep 0: the production sign-up limit is 5 per hour per IP (in memory) and every retry signs up again.
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // 1) bring the TEST database up to date and add the built-in categories,
    // 2) build shared → server → client, 3) start the API, which also serves the built React app.
    // This runs before the tests (Playwright starts the web server before anything else).
    command:
      'cd server && npx prisma migrate deploy && npx tsx prisma/seed.ts && cd .. && npm run build && node server/dist/index.js',
    url: `${baseURL}/api/v1/health`,
    timeout: 240_000,
    // Keep false: a fresh server per run also resets the in-memory rate limits.
    reuseExistingServer: false,
    stdout: 'pipe', // shows build errors; the server itself logs no secrets
    stderr: 'pipe',
    env: {
      NODE_ENV: 'production',
      PORT: String(PORT),
      DATABASE_URL: env.testDatabaseUrl,
      SESSION_SECRET: env.sessionSecret,
      CLIENT_ORIGIN: '',
    },
  },
})
