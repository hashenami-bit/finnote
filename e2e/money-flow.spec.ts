import { expect, test, type Page } from '@playwright/test'
import { collectConsoleErrors, field, newUser, register, som } from './helpers'

/** The card on the Accounts page for one account (its heading is the account name). */
const accountCard = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) })

/** One summary card on the Dashboard (its heading is the label, e.g. "Expenses"). */
const kpiCard = (page: Page, label: string) =>
  page
    .getByRole('region', { name: 'Summary for the selected period' })
    .locator(':scope > *') // the cards are the direct children of the summary section
    .filter({ has: page.getByRole('heading', { name: label, exact: true }) })

async function addAccount(page: Page, name: string, openingBalance: string) {
  await page.getByRole('button', { name: 'Add account', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add account' })
  await dialog.getByLabel('Account name').fill(name)
  await dialog.getByLabel('Opening balance (soʻm)').fill(openingBalance)
  await dialog.getByRole('button', { name: 'Add account', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(accountCard(page, name)).toBeVisible()
}

async function makeTransfer(page: Page, from: string, to: string, amount: string) {
  await page.getByLabel('From account').selectOption({ label: from })
  await page.getByLabel('To account').selectOption({ label: to })
  await page.getByLabel('Amount (soʻm)').fill(amount)
  await page.getByRole('button', { name: 'Make transfer' }).click()
}

test('main journey: register → accounts → expense → transfer → goal → dashboard', async ({
  page,
}) => {
  // Expected failures: "who am I?" (/auth/me) before sign-up, and the overdraft refused on purpose (422).
  const errors = collectConsoleErrors(page, [
    { path: '/auth/me', status: 401 },
    { path: '/transfers', status: 422 },
  ])
  await register(page, newUser())

  await test.step('add two accounts', async () => {
    await addAccount(page, 'Main card', '1000000')
    await addAccount(page, 'Cash', '0')
    await expect(accountCard(page, 'Main card')).toContainText(som('1 000 000'))
  })

  await test.step('record an expense of 150 000', async () => {
    await page.getByRole('link', { name: 'Transactions' }).click()
    // Two buttons say "Add transaction" while the list is empty (page header + empty state); use the header one.
    await page.getByRole('button', { name: 'Add transaction' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(field('Title')).fill('Groceries')
    await dialog.getByLabel('Amount (soʻm)').fill('150000')
    await dialog.getByLabel(field('Account')).selectOption({ label: 'Main card' })
    await dialog.getByRole('button', { name: 'Add transaction' }).click()
    await expect(dialog).toBeHidden()
    await expect(
      page.getByRole('table').getByRole('row').filter({ hasText: 'Groceries' }),
    ).toContainText(som('150 000'))
  })

  await test.step('transfer 200 000 from Main card to Cash', async () => {
    await page.getByRole('link', { name: 'Transfers' }).click()
    await makeTransfer(page, 'Main card', 'Cash', '200000')
    await expect(page.getByText('Transfer made')).toBeVisible()
    const history = page.getByRole('table', { name: 'Transfer history' })
    await expect(history.getByRole('row').filter({ hasText: 'Main card' })).toContainText(
      som('200 000'),
    )
  })

  await test.step('a transfer bigger than the balance is blocked', async () => {
    await makeTransfer(page, 'Cash', 'Main card', '999999')
    await expect(page.getByRole('alert')).toContainText('Not enough money in the source account')
    await expect(
      page.getByRole('table', { name: 'Transfer history' }).getByRole('row'),
    ).toHaveCount(2) // header + 1
  })

  await test.step('balances are worked out from transactions and transfers', async () => {
    await page.getByRole('link', { name: 'Accounts' }).click()
    await expect(accountCard(page, 'Main card')).toContainText(som('650 000')) // 1 000 000 − 150 000 − 200 000
    await expect(accountCard(page, 'Cash')).toContainText(som('200 000'))
  })

  await test.step('create a savings goal and add a contribution', async () => {
    await page.getByRole('link', { name: 'Savings Goals' }).click()
    await page.getByRole('button', { name: 'New goal', exact: true }).click()
    const form = page.getByRole('dialog', { name: 'New goal' })
    await form.getByLabel('Goal name').fill('New laptop')
    await form.getByLabel('Target amount (soʻm)').fill('1000000')
    await form.getByRole('button', { name: 'Create goal' }).click()
    await expect(form).toBeHidden()

    await page.getByRole('button', { name: 'Open details for New laptop' }).click()
    const detail = page.getByRole('dialog', { name: 'New laptop' })
    await detail.getByLabel('Amount (soʻm)').fill('250000')
    await detail.getByRole('button', { name: 'Add contribution' }).click()
    await expect(page.getByText('Contribution added')).toBeVisible()
    await expect(detail).toContainText('(25%)')
  })

  await test.step('dashboard totals: transfers are not counted as spending', async () => {
    await page.goto('/dashboard')
    await expect(kpiCard(page, 'Total balance')).toContainText(som('850 000')) // both accounts together
    await expect(kpiCard(page, 'Expenses')).toContainText(som('150 000')) // only the groceries, not the transfer
    await expect(kpiCard(page, 'Income')).toContainText(som('0'))
  })

  expect(errors, 'no console errors (e.g. CSP violations)').toEqual([])
})
