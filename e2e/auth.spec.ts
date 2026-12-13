import { expect, test } from '@playwright/test'
import { collectConsoleErrors, login, logout, newUser, register } from './helpers'

test.describe('Sign-up, log-in and protected pages', () => {
  test('a visitor who is not logged in is sent to the login page', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  })

  test('sign-up form shows errors for bad input and sends nothing', async ({ page }) => {
    let registerCalls = 0
    page.on('request', (req) => {
      if (req.url().endsWith('/api/v1/auth/register')) registerCalls++
    })
    await page.goto('/register')
    await page.getByLabel('Email', { exact: true }).fill('not-an-email')
    await page.getByLabel('Password', { exact: true }).fill('short')
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(page.getByText('Password must be at least 8 characters')).toBeVisible()
    await expect(page).toHaveURL(/\/register$/)
    expect(registerCalls).toBe(0) // the browser checked the form before calling the API
  })

  test('register, log out, wrong password, then log in again', async ({ page, context }) => {
    // Expected 401s: the wrong password, and the app asking "who am I?" (/auth/me) while logged out.
    const errors = collectConsoleErrors(page, [
      { path: '/auth/login', status: 401 },
      { path: '/auth/me', status: 401 },
    ])
    const user = newUser()

    await register(page, user)
    await expect(page.getByRole('heading', { level: 1, name: 'Accounts' })).toBeVisible()

    // The session cookie is HttpOnly (JavaScript cannot read it) and SameSite=Lax.
    const session = (await context.cookies()).find((c) => c.httpOnly)
    expect(session, 'a session cookie is set').toBeDefined()
    expect(session?.sameSite).toBe('Lax')
    expect(session?.secure).toBe(true) // production build: cookie only travels over HTTPS (localhost counts)
    expect(await page.evaluate(() => document.cookie)).not.toContain(session?.name ?? '-')

    await logout(page, user)
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/) // logged out = no access any more

    await login(page, { email: user.email, password: 'wrong-password-123' })
    await expect(page.getByRole('alert')).toContainText('Incorrect email or password')
    await expect(page).toHaveURL(/\/login/)

    await login(page, user)
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()

    expect(errors, 'no console errors (e.g. CSP violations)').toEqual([])
  })
})
