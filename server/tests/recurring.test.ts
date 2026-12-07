import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, addMonths, formatDate, parseDate, todayIso } from '../src/lib/dates.js'
import { API, balanceOf, makeAccount, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent
let acc: { id: string }
const today = parseDate(todayIso())

beforeAll(async () => {
  await resetDb()
  u = (await newUser('recurring')).agent
  acc = await makeAccount(u, 'Recurring account', '1000.00')
})
afterAll(() => prisma.$disconnect())

const rule = (extra: Record<string, unknown>) =>
  u.post(`${API}/recurring-transactions`).send({
    accountId: acc.id, title: 'Rule', amount: '10.00', type: 'EXPENSE', frequency: 'MONTHLY', startDate: todayIso(), ...extra,
  })

describe('recurring transactions', () => {
  it('creates a rule whose next execution is the start date', async () => {
    const start = formatDate(addDays(today, 30))
    const res = await rule({ startDate: start })
    expect(res.status).toBe(201)
    expect(res.body.nextExecutionDate).toBe(start)
    expect(res.body.isActive).toBe(true)
    expect((await rule({ startDate: '2026-05-01', endDate: '2026-04-01' })).status).toBe(400)
  })

  it('run creates the missing monthly transactions, advances the date, and is idempotent', async () => {
    const a = await makeAccount(u, 'Monthly acc', '500.00')
    const start = formatDate(addMonths(today, -2))
    const created = (await rule({ accountId: a.id, title: 'Monthly rent', amount: '100.00', startDate: start })).body

    const first = await u.post(`${API}/recurring-transactions/run`)
    expect(first.status).toBe(200)
    expect(first.body.created).toBeGreaterThanOrEqual(3)
    const count = await prisma.transaction.count({ where: { recurringId: created.id } })
    expect(count).toBe(first.body.created) // only this rule is due so far
    expect(await balanceOf(u, a.id)).toBe((500 - 100 * count).toFixed(2))

    const second = await u.post(`${API}/recurring-transactions/run`)
    expect(second.body.created).toBe(0) // running twice never duplicates
    expect(await prisma.transaction.count({ where: { recurringId: created.id } })).toBe(count)

    const list = await u.get(`${API}/recurring-transactions`)
    const updated = list.body.find((r: { id: string }) => r.id === created.id)
    expect(updated.nextExecutionDate > todayIso()).toBe(true)
  })

  it('a reset next date plus run again still does not duplicate (database unique key)', async () => {
    const a = await makeAccount(u, 'Idem acc', '500.00')
    const start = formatDate(addDays(today, -14))
    const r = (await rule({ accountId: a.id, frequency: 'WEEKLY', startDate: start, title: 'Weekly' })).body
    await u.post(`${API}/recurring-transactions/run`)
    const before = await prisma.transaction.count({ where: { recurringId: r.id } })
    expect(before).toBe(3) // today-14, today-7, today
    await prisma.recurringTransaction.update({ where: { id: r.id }, data: { nextExecutionDate: parseDate(start) } })
    const again = await u.post(`${API}/recurring-transactions/run`)
    expect(again.body.created).toBe(0)
    expect(await prisma.transaction.count({ where: { recurringId: r.id } })).toBe(before)
  })

  it('respects the end date, inactive rules and other users', async () => {
    const a = await makeAccount(u, 'End acc', '500.00')
    const ended = (
      await rule({ accountId: a.id, frequency: 'WEEKLY', startDate: formatDate(addDays(today, -21)), endDate: formatDate(addDays(today, -10)), title: 'Ended' })
    ).body
    const paused = (await rule({ accountId: a.id, startDate: formatDate(addDays(today, -1)), title: 'Paused' })).body
    await u.patch(`${API}/recurring-transactions/${paused.id}`).send({ isActive: false })

    const other = (await newUser('other-recurring')).agent
    const otherAcc = await makeAccount(other, 'Other acc', '10.00')
    await other.post(`${API}/recurring-transactions`).send({
      accountId: otherAcc.id, title: 'Theirs', amount: '1.00', type: 'EXPENSE', frequency: 'WEEKLY', startDate: formatDate(addDays(today, -7)),
    })

    await u.post(`${API}/recurring-transactions/run`)
    expect(await prisma.transaction.count({ where: { recurringId: ended.id } })).toBe(2) // -21 and -14 only
    expect(await prisma.transaction.count({ where: { recurringId: paused.id } })).toBe(0)
    expect(await prisma.transaction.count({ where: { title: 'Theirs' } })).toBe(0) // other user's rule not touched by u
  })

  it('month-end rules do not drift (Jan 31 -> Feb 28 -> Mar 31)', async () => {
    const a = await makeAccount(u, 'Drift acc', '0')
    const r = (await rule({ accountId: a.id, title: 'Drift', startDate: '2026-01-31', endDate: '2026-03-31' })).body
    await u.post(`${API}/recurring-transactions/run`)
    const dates = (await prisma.transaction.findMany({ where: { recurringId: r.id }, orderBy: { transactionDate: 'asc' } })).map((t) => formatDate(t.transactionDate))
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
  })

  it('caps one run at 100 occurrences per rule', async () => {
    const a = await makeAccount(u, 'Cap acc', '0')
    const r = (await rule({ accountId: a.id, title: 'Cap', frequency: 'WEEKLY', startDate: formatDate(addDays(today, -7 * 150)) })).body
    const run = await u.post(`${API}/recurring-transactions/run`)
    expect(run.body.created).toBe(100)
    const second = await u.post(`${API}/recurring-transactions/run`)
    expect(second.body.created).toBe(51) // the remaining ones (151 in total)
    expect(await prisma.transaction.count({ where: { recurringId: r.id } })).toBe(151)
  })

  it('updates and deletes (generated transactions are kept)', async () => {
    const a = await makeAccount(u, 'Del acc', '0')
    const r = (await rule({ accountId: a.id, title: 'Del', startDate: todayIso() })).body
    await u.post(`${API}/recurring-transactions/run`)
    const patched = await u.patch(`${API}/recurring-transactions/${r.id}`).send({ amount: '12.34', title: 'Renamed' })
    expect(patched.body).toMatchObject({ amount: '12.34', title: 'Renamed' })
    expect((await u.patch(`${API}/recurring-transactions/${r.id}`).send({})).status).toBe(400)
    expect((await u.delete(`${API}/recurring-transactions/${r.id}`)).status).toBe(204)
    expect(await prisma.transaction.count({ where: { accountId: a.id } })).toBe(1)
  })
})
