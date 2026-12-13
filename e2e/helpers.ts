import { expect, type Page } from '@playwright/test'

export interface TestUser {
  name: string
  email: string
  password: string
}

/** A new, unique user for each test, so tests never depend on each other's data. */
export function newUser(): TestUser {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return { name: 'Test Student', email: `e2e-${id}@example.test`, password: `E2e-pass-${id}` }
}

/** Exact label of a form field. Required fields add " *" to the label, so that is allowed. */
export function field(label: string): RegExp {
  return new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( \\*)?$`)
}

/** Fills the sign-up form. After sign-up the app opens the Accounts page. */
export async function register(page: Page, user: TestUser) {
  await page.goto('/register')
  await page.getByLabel('Name', { exact: true }).fill(user.name)
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/accounts$/)
}

export async function login(page: Page, user: Pick<TestUser, 'email' | 'password'>) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Log in' }).click()
}

export async function logout(page: Page, user: TestUser) {
  await page.getByRole('button', { name: user.name }).click()
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}

/**
 * Money as the app shows it: "1 250 000 soʻm" (non-breaking spaces between groups).
 * The number must not continue an earlier digit group, so "150 000" does not match "1 150 000".
 */
export function som(amount: string): RegExp {
  const pattern = amount.replace(/ /g, '\\s')
  return new RegExp(`(?<!\\d)(?<!\\d\\s)${pattern}\\ssoʻm`)
}

/** A failed request the test causes on purpose, e.g. a wrong password (401 on /auth/login). */
export interface ExpectedFailure {
  path: string
  status: number
}

/**
 * Collects errors the page logs: scripts or styles blocked by the Content Security Policy,
 * crashes, and any failed request (404, 403 CSRF, 429 rate limit...) that is not in `expected`.
 */
export function collectConsoleErrors(page: Page, expected: ExpectedFailure[] = []): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const failed = /Failed to load resource: the server responded with a status of (\d{3})/.exec(
      msg.text(),
    )
    if (failed) {
      const status = Number(failed[1])
      const url = msg.location().url
      const pathname = url ? new URL(url).pathname : ''
      if (expected.some((e) => e.status === status && pathname.endsWith(e.path))) return
      errors.push(`${status} ${url}`)
      return
    }
    errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}
