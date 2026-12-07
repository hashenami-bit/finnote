import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, balanceOf, categoryId, makeAccount, makeTx, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent
let acc: { id: string }

beforeAll(async () => {
  await resetDb()
  u = (await newUser('tx')).agent
  acc = await makeAccount(u, 'Main', '100.00')
})
afterAll(() => prisma.$disconnect())

const base = () => ({ accountId: acc.id, amount: '10.00', type: 'EXPENSE', title: 'Coffee', transactionDate: '2026-12-01' })

describe('validation', () => {
  it.each([
    ['zero amount', { amount: '0' }],
    ['negative amount', { amount: '-5.00' }],
    ['three decimals', { amount: '1.005' }],
    ['not a number', { amount: 'abc' }],
    ['too big', { amount: '1000000000000.00' }],
    ['bad date', { transactionDate: '2026-02-30' }],
    ['date in wrong format', { transactionDate: '01/12/2026' }],
    ['empty title', { title: '   ' }],
    ['bad type', { type: 'TRANSFER' }],
    ['bad account id', { accountId: 'nope' }],
  ])('rejects %s with 400', async (_name, patch) => {
    const res = await u.post(`${API}/transactions`).send({ ...base(), ...patch })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.details.length).toBeGreaterThan(0)
  })

  it('rejects a category of the wrong type with details path categoryId', async () => {
    const salary = await categoryId(u, 'Salary') // INCOME category on an EXPENSE transaction
    const res = await u.post(`${API}/transactions`).send({ ...base(), categoryId: salary })
    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('categoryId')
  })

  it('rejects malformed JSON with 400', async () => {
    const res = await u.post(`${API}/transactions`).set('Content-Type', 'application/json').send('{"oops"')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  it('PATCH with an empty body is rejected', async () => {
    const tx = await makeTx(u, acc.id, '1.00', 'EXPENSE')
    expect((await u.patch(`${API}/transactions/${tx.id}`).send({})).status).toBe(400)
  })
})

describe('balances follow create, edit and delete', () => {
  it('create, edit amount, change type, delete', async () => {
    const account = await makeAccount(u, 'Balance test', '100.00')
    const tx = await makeTx(u, account.id, '30.00', 'EXPENSE')
    expect(await balanceOf(u, account.id)).toBe('70.00')

    await u.patch(`${API}/transactions/${tx.id}`).send({ amount: '45.50' })
    expect(await balanceOf(u, account.id)).toBe('54.50')

    // Type change needs a type-compatible category; none is set, so this is allowed.
    await u.patch(`${API}/transactions/${tx.id}`).send({ type: 'INCOME' })
    expect(await balanceOf(u, account.id)).toBe('145.50')

    expect((await u.delete(`${API}/transactions/${tx.id}`)).status).toBe(204)
    expect(await balanceOf(u, account.id)).toBe('100.00')
  })

  it('moving a transaction to another account moves its effect', async () => {
    const one = await makeAccount(u, 'Move from', '50.00')
    const two = await makeAccount(u, 'Move to', '0')
    const tx = await makeTx(u, one.id, '20.00', 'INCOME')
    await u.patch(`${API}/transactions/${tx.id}`).send({ accountId: two.id })
    expect(await balanceOf(u, one.id)).toBe('50.00')
    expect(await balanceOf(u, two.id)).toBe('20.00')
  })

  it('PATCH re-validates the new combination (type change with an old category)', async () => {
    const food = await categoryId(u, 'Food & groceries')
    const tx = await makeTx(u, acc.id, '5.00', 'EXPENSE', { categoryId: food })
    const res = await u.patch(`${API}/transactions/${tx.id}`).send({ type: 'INCOME' })
    expect(res.status).toBe(400)
    expect(res.body.error.details[0].path).toBe('categoryId')
    // Changing both together is fine
    const salary = await categoryId(u, 'Salary')
    expect((await u.patch(`${API}/transactions/${tx.id}`).send({ type: 'INCOME', categoryId: salary })).status).toBe(200)
  })

  it('PATCH does not wipe the description when it is not sent', async () => {
    const tx = await makeTx(u, acc.id, '5.00', 'EXPENSE', { description: 'keep me' })
    const res = await u.patch(`${API}/transactions/${tx.id}`).send({ title: 'New title' })
    expect(res.body.description).toBe('keep me')
    const cleared = await u.patch(`${API}/transactions/${tx.id}`).send({ description: null })
    expect(cleared.body.description).toBeNull()
  })
})

describe('decimal precision', () => {
  it('0.1 + 0.2 is exactly 0.30', async () => {
    const account = await makeAccount(u, 'Precision', '0.10')
    await makeTx(u, account.id, '0.20', 'INCOME')
    expect(await balanceOf(u, account.id)).toBe('0.30')
  })

  it('many small amounts add up exactly', async () => {
    const account = await makeAccount(u, 'Cents', '0')
    for (let i = 0; i < 10; i++) await makeTx(u, account.id, '0.10', 'INCOME')
    expect(await balanceOf(u, account.id)).toBe('1.00')
    const largest = await makeTx(u, account.id, '999999999999.99', 'INCOME')
    expect(await balanceOf(u, account.id)).toBe('1000000000000.99')
    expect(largest.id).toBeTruthy()
  })
})

describe('list, filters and pagination', () => {
  beforeAll(async () => {
    const account = await makeAccount(u, 'Filter account', '0')
    const food = await categoryId(u, 'Food & groceries')
    await makeTx(u, account.id, '10.00', 'EXPENSE', { title: 'Bread', categoryId: food, transactionDate: '2026-01-05', description: 'Bakery' })
    await makeTx(u, account.id, '20.00', 'EXPENSE', { title: 'Milk', categoryId: food, transactionDate: '2026-01-10' })
    await makeTx(u, account.id, '500.00', 'INCOME', { title: 'Pay', transactionDate: '2026-01-15' })
  })

  it('filters by type, search (case-insensitive, title and description) and dates', async () => {
    expect((await u.get(`${API}/transactions?type=INCOME&from=2026-01-01&to=2026-01-31`)).body.total).toBe(1)
    expect((await u.get(`${API}/transactions?search=BREAD`)).body.total).toBe(1)
    expect((await u.get(`${API}/transactions?search=bakery`)).body.total).toBe(1)
    expect((await u.get(`${API}/transactions?from=2026-01-08&to=2026-01-12`)).body.data[0].title).toBe('Milk')
  })

  it('paginates and sorts', async () => {
    const page = await u.get(`${API}/transactions?from=2026-01-01&to=2026-01-31&pageSize=2&page=2&sort=amount&order=asc`)
    expect(page.body.total).toBe(3)
    expect(page.body.totalPages).toBe(2)
    expect(page.body.data).toHaveLength(1)
    expect(page.body.data[0].amount).toBe('500.00')
  })

  it('rejects a bad pageSize and an inverted date range', async () => {
    expect((await u.get(`${API}/transactions?pageSize=1000`)).status).toBe(400)
    expect((await u.get(`${API}/transactions?from=2026-02-01&to=2026-01-01`)).status).toBe(400)
  })
})

describe('accounts and categories rules', () => {
  it('cannot delete an account that has transactions (409), can delete an empty one', async () => {
    const used = await makeAccount(u, 'Used', '0')
    await makeTx(u, used.id, '1.00', 'INCOME')
    const res = await u.delete(`${API}/accounts/${used.id}`)
    expect(res.status).toBe(409)
    expect(res.body.error.message).toMatch(/transaction/)

    const empty = await makeAccount(u, 'Empty', '0')
    expect((await u.delete(`${API}/accounts/${empty.id}`)).status).toBe(204)
  })

  it('rejects duplicate account names (409) and negative opening balance (400)', async () => {
    await makeAccount(u, 'Unique name', '0')
    expect((await u.post(`${API}/accounts`).send({ name: 'unique name', type: 'CASH' })).status).toBe(409)
    expect((await u.post(`${API}/accounts`).send({ name: 'Negative', type: 'CASH', openingBalance: '-1' })).status).toBe(400)
  })

  it('built-in categories cannot be deleted (403); own ones can, and transactions keep their data', async () => {
    const food = await categoryId(u, 'Food & groceries')
    const forbidden = await u.delete(`${API}/categories/${food}`)
    expect(forbidden.status).toBe(403)
    expect(forbidden.body.error.code).toBe('FORBIDDEN')

    const own = (await u.post(`${API}/categories`).send({ name: 'Pets', type: 'EXPENSE' })).body
    expect(own.isDefault).toBe(false)
    const tx = await makeTx(u, acc.id, '3.00', 'EXPENSE', { categoryId: own.id })
    expect((await u.delete(`${API}/categories/${own.id}`)).status).toBe(204)
    const after = await u.get(`${API}/transactions/${tx.id}`)
    expect(after.status).toBe(200)
    expect(after.body.category).toBeNull()
  })

  it('lists built-in categories with isDefault and filters by type', async () => {
    const res = await u.get(`${API}/categories?type=INCOME`)
    expect(res.body.every((c: { type: string }) => c.type === 'INCOME')).toBe(true)
    expect(res.body.find((c: { name: string }) => c.name === 'Salary').isDefault).toBe(true)
    expect((await u.post(`${API}/categories`).send({ name: 'salary', type: 'INCOME' })).status).toBe(409)
  })
})
