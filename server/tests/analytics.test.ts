import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMonths, formatDate, parseDate, todayIso } from '../src/lib/dates.js'
import { API, categoryId, makeAccount, makeTx, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent
let a: { id: string }
let b: { id: string }

/*
 * Known dataset (January 2026 unless noted):
 *   Account A opening 1000.00, Account B opening 200.00
 *   01-05 INCOME   3000.00 Salary         (A)
 *   01-10 EXPENSE   300.10 Food           (A)
 *   01-10 EXPENSE   199.90 Food           (B)
 *   01-20 EXPENSE   100.00 Transport      (A)
 *   01-25 EXPENSE    50.00 (no category)  (A)
 *   02-03 INCOME    500.00 Freelance      (B)   (outside January)
 *   transfer A -> B 400.00 on 01-12
 */
beforeAll(async () => {
  await resetDb()
  u = (await newUser('analytics')).agent
  a = await makeAccount(u, 'A', '1000.00')
  b = await makeAccount(u, 'B', '200.00')
  const food = await categoryId(u, 'Food & groceries')
  const transport = await categoryId(u, 'Transport')
  await makeTx(u, a.id, '3000.00', 'INCOME', { categoryId: await categoryId(u, 'Salary'), transactionDate: '2026-01-05' })
  await makeTx(u, a.id, '300.10', 'EXPENSE', { categoryId: food, transactionDate: '2026-01-10' })
  await makeTx(u, b.id, '199.90', 'EXPENSE', { categoryId: food, transactionDate: '2026-01-10' })
  await makeTx(u, a.id, '100.00', 'EXPENSE', { categoryId: transport, transactionDate: '2026-01-20' })
  await makeTx(u, a.id, '50.00', 'EXPENSE', { transactionDate: '2026-01-25' })
  await makeTx(u, b.id, '500.00', 'INCOME', { categoryId: await categoryId(u, 'Freelance'), transactionDate: '2026-02-03' })
  const t = await u.post(`${API}/transfers`).send({ sourceAccountId: a.id, destinationAccountId: b.id, amount: '400.00', transferDate: '2026-01-12' })
  expect(t.status).toBe(201)
})
afterAll(() => prisma.$disconnect())

const jan = 'from=2026-01-01&to=2026-01-31'

describe('analytics overview', () => {
  it('has exact numbers on a known dataset', async () => {
    const res = await u.get(`${API}/analytics/overview?${jan}`)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      from: '2026-01-01',
      to: '2026-01-31',
      // all-time balances: A = 1000+3000-300.10-100-50-400 = 3149.90 ; B = 200-199.90+500+400 = 900.10
      totalBalance: '4050.00',
      income: '3000.00',
      expenses: '650.00', // 300.10 + 199.90 + 100 + 50, transfer not counted
      netCashFlow: '2350.00',
      savingsRate: 78.3, // 2350 / 3000 = 78.33...
      accountCount: 2,
      transactionCount: 5,
    })
  })

  it('savingsRate is null when there is no income and balance ignores the date range', async () => {
    const res = await u.get(`${API}/analytics/overview?from=2025-01-01&to=2025-01-31`)
    expect(res.body).toMatchObject({ income: '0.00', expenses: '0.00', savingsRate: null, totalBalance: '4050.00', transactionCount: 0 })
  })

  it('validates the date range', async () => {
    expect((await u.get(`${API}/analytics/overview`)).status).toBe(400)
    expect((await u.get(`${API}/analytics/overview?from=2026-02-01&to=2026-01-01`)).status).toBe(400)
    expect((await u.get(`${API}/analytics/overview?from=bad&to=2026-01-01`)).status).toBe(400)
  })

  it('only counts the logged-in user', async () => {
    const other = (await newUser('analytics-other')).agent
    const res = await other.get(`${API}/analytics/overview?${jan}`)
    expect(res.body).toMatchObject({ income: '0.00', totalBalance: '0.00', accountCount: 0 })
  })
})

describe('income-expenses series', () => {
  it('uses day buckets for short ranges and fills empty days with 0.00', async () => {
    const res = await u.get(`${API}/analytics/income-expenses?${jan}`)
    expect(res.body.granularity).toBe('day')
    expect(res.body.points).toHaveLength(31)
    expect(res.body.points[0]).toEqual({ period: '2026-01-01', income: '0.00', expenses: '0.00' })
    expect(res.body.points[4]).toEqual({ period: '2026-01-05', income: '3000.00', expenses: '0.00' })
    expect(res.body.points[9]).toEqual({ period: '2026-01-10', income: '0.00', expenses: '500.00' })
  })

  it('uses month buckets for ranges longer than 62 days', async () => {
    const res = await u.get(`${API}/analytics/income-expenses?from=2025-12-01&to=2026-03-31`)
    expect(res.body.granularity).toBe('month')
    expect(res.body.points.map((p: { period: string }) => p.period)).toEqual(['2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01'])
    expect(res.body.points[1]).toEqual({ period: '2026-01-01', income: '3000.00', expenses: '650.00' })
    expect(res.body.points[2]).toEqual({ period: '2026-02-01', income: '500.00', expenses: '0.00' })
    expect(res.body.points[0]).toMatchObject({ income: '0.00', expenses: '0.00' })
  })

  it('switches at 62 days (62 = days, 63 = months)', async () => {
    expect((await u.get(`${API}/analytics/income-expenses?from=2026-01-01&to=2026-03-03`)).body.granularity).toBe('day') // 62 days
    expect((await u.get(`${API}/analytics/income-expenses?from=2026-01-01&to=2026-03-04`)).body.granularity).toBe('month') // 63 days
  })
})

describe('category breakdown', () => {
  it('sorts descending, names uncategorized and gives percentages', async () => {
    const res = await u.get(`${API}/analytics/categories?${jan}`)
    expect(res.body).toEqual([
      { categoryId: expect.any(String), name: 'Food & groceries', total: '500.00', percent: 76.9 },
      { categoryId: expect.any(String), name: 'Transport', total: '100.00', percent: 15.3 },
      { categoryId: null, name: 'Uncategorized', total: '50.00', percent: 7.6 },
    ])
  })

  it('supports type=INCOME and rejects an unknown type', async () => {
    const res = await u.get(`${API}/analytics/categories?${jan}&type=INCOME`)
    expect(res.body).toHaveLength(1)
    expect(res.body[0]).toMatchObject({ name: 'Salary', total: '3000.00', percent: 100 })
    expect((await u.get(`${API}/analytics/categories?${jan}&type=NOPE`)).status).toBe(400)
  })
})

describe('trends', () => {
  it('returns the last N calendar months including the current one, zero-filled', async () => {
    const thisMonth = parseDate(todayIso())
    const t = (await newUser('trend')).agent
    const own = await makeAccount(t, 'T', '0')
    await makeTx(t, own.id, '10.00', 'EXPENSE', { transactionDate: todayIso() })
    await makeTx(t, own.id, '25.00', 'INCOME', { transactionDate: formatDate(addMonths(thisMonth, -2)) })

    const res = await t.get(`${API}/analytics/trends?months=4`)
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(4)
    const expectedMonths = [-3, -2, -1, 0].map((n) => formatDate(addMonths(new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth(), 1)), n)).slice(0, 7))
    expect(res.body.map((p: { month: string }) => p.month)).toEqual(expectedMonths)
    expect(res.body[1]).toEqual({ month: expectedMonths[1], income: '25.00', expenses: '0.00' })
    expect(res.body[3]).toEqual({ month: expectedMonths[3], income: '0.00', expenses: '10.00' })
    expect(res.body[0]).toEqual({ month: expectedMonths[0], income: '0.00', expenses: '0.00' })
  })

  it('defaults to 6 months and validates 1..24', async () => {
    expect((await u.get(`${API}/analytics/trends`)).body).toHaveLength(6)
    expect((await u.get(`${API}/analytics/trends?months=24`)).body).toHaveLength(24)
    expect((await u.get(`${API}/analytics/trends?months=1`)).body).toHaveLength(1)
    expect((await u.get(`${API}/analytics/trends?months=0`)).status).toBe(400)
    expect((await u.get(`${API}/analytics/trends?months=25`)).status).toBe(400)
  })
})

describe('account activity', () => {
  it('shows per-account totals, transfers and the current balance', async () => {
    const res = await u.get(`${API}/analytics/accounts?${jan}`)
    expect(res.body).toEqual([
      { accountId: a.id, name: 'A', income: '3000.00', expenses: '450.10', transfersIn: '0.00', transfersOut: '400.00', balance: '3149.90' },
      { accountId: b.id, name: 'B', income: '0.00', expenses: '199.90', transfersIn: '400.00', transfersOut: '0.00', balance: '900.10' },
    ])
  })
})
