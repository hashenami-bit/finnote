import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, balanceOf, makeAccount, makeTx, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent

beforeAll(async () => {
  await resetDb()
  u = (await newUser('transfer')).agent
})
afterAll(() => prisma.$disconnect())

const transfer = (from: string, to: string, amount: string) =>
  u.post(`${API}/transfers`).send({ sourceAccountId: from, destinationAccountId: to, amount, transferDate: '2026-12-01' })

describe('transfers', () => {
  it('moves money atomically: source down, destination up, total unchanged', async () => {
    const a = await makeAccount(u, 'T-A', '100.00')
    const b = await makeAccount(u, 'T-B', '10.00')
    const res = await transfer(a.id, b.id, '40.25')
    expect(res.status).toBe(201)
    expect(res.body.amount).toBe('40.25')
    expect(res.body.sourceAccount.name).toBe('T-A')
    expect(await balanceOf(u, a.id)).toBe('59.75')
    expect(await balanceOf(u, b.id)).toBe('50.25')
  })

  it('rejects the same account (400) and bad amounts (400)', async () => {
    const a = await makeAccount(u, 'Same', '100.00')
    const b = await makeAccount(u, 'Other', '0')
    const same = await transfer(a.id, a.id, '1.00')
    expect(same.status).toBe(400)
    expect(same.body.error.details[0].path).toBe('destinationAccountId')
    expect((await transfer(a.id, b.id, '0')).status).toBe(400)
    expect((await transfer(a.id, b.id, '-1')).status).toBe(400)
    expect((await transfer(a.id, b.id, '1.999')).status).toBe(400)
  })

  it('rejects insufficient funds with 422 and changes nothing', async () => {
    const a = await makeAccount(u, 'Poor', '10.00')
    const b = await makeAccount(u, 'Rich', '0')
    const res = await transfer(a.id, b.id, '10.01')
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('INSUFFICIENT_FUNDS')
    expect(await balanceOf(u, a.id)).toBe('10.00')
    expect(await balanceOf(u, b.id)).toBe('0.00')
    expect((await u.get(`${API}/transfers?accountId=${a.id}`)).body.total).toBe(0)
    // the exact balance can be transferred
    expect((await transfer(a.id, b.id, '10.00')).status).toBe(201)
  })

  it('expenses reduce what can be transferred', async () => {
    const a = await makeAccount(u, 'Spent', '50.00')
    const b = await makeAccount(u, 'Dest', '0')
    await makeTx(u, a.id, '30.00', 'EXPENSE')
    expect((await transfer(a.id, b.id, '25.00')).status).toBe(422)
    expect((await transfer(a.id, b.id, '20.00')).status).toBe(201)
  })

  it('concurrent transfers cannot overdraw the source account', async () => {
    const a = await makeAccount(u, 'Race source', '100.00')
    const b = await makeAccount(u, 'Race dest', '0')
    // 5 parallel requests of 30 each: only 3 fit into 100.
    const results = await Promise.all(Array.from({ length: 5 }, () => transfer(a.id, b.id, '30.00')))
    const statuses = results.map((r) => r.status).sort()
    expect(statuses.filter((s) => s === 201)).toHaveLength(3)
    expect(statuses.filter((s) => s === 422)).toHaveLength(2)
    expect(await balanceOf(u, a.id)).toBe('10.00')
    expect(await balanceOf(u, b.id)).toBe('90.00')
  })

  it('opposite concurrent transfers do not deadlock', async () => {
    const a = await makeAccount(u, 'Dead A', '100.00')
    const b = await makeAccount(u, 'Dead B', '100.00')
    const results = await Promise.all([
      ...Array.from({ length: 4 }, () => transfer(a.id, b.id, '10.00')),
      ...Array.from({ length: 4 }, () => transfer(b.id, a.id, '10.00')),
    ])
    expect(results.every((r) => r.status === 201)).toBe(true)
    expect(await balanceOf(u, a.id)).toBe('100.00')
    expect(await balanceOf(u, b.id)).toBe('100.00')
  })

  it('lists with pagination and an account filter', async () => {
    const a = await makeAccount(u, 'List A', '100.00')
    const b = await makeAccount(u, 'List B', '0')
    const c = await makeAccount(u, 'List C', '0')
    await transfer(a.id, b.id, '1.00')
    await transfer(a.id, c.id, '2.00')
    const forB = await u.get(`${API}/transfers?accountId=${b.id}`)
    expect(forB.body.total).toBe(1)
    const page = await u.get(`${API}/transfers?accountId=${a.id}&pageSize=1&page=2`)
    expect(page.body.total).toBe(2)
    expect(page.body.data).toHaveLength(1)
  })

  it('deleting a transfer restores both balances; blocked if destination already spent it', async () => {
    const a = await makeAccount(u, 'Del A', '100.00')
    const b = await makeAccount(u, 'Del B', '0')
    const t1 = (await transfer(a.id, b.id, '60.00')).body
    await makeTx(u, b.id, '50.00', 'EXPENSE')
    const blocked = await u.delete(`${API}/transfers/${t1.id}`)
    expect(blocked.status).toBe(422)
    expect(await balanceOf(u, a.id)).toBe('40.00')

    const t2 = (await transfer(a.id, b.id, '10.00')).body // b now has 20
    expect((await u.delete(`${API}/transfers/${t2.id}`)).status).toBe(204)
    expect(await balanceOf(u, a.id)).toBe('40.00')
    expect(await balanceOf(u, b.id)).toBe('10.00')
  })

  it('an account with transfers cannot be deleted (409)', async () => {
    const a = await makeAccount(u, 'Keep A', '10.00')
    const b = await makeAccount(u, 'Keep B', '0')
    await transfer(a.id, b.id, '1.00')
    expect((await u.delete(`${API}/accounts/${b.id}`)).status).toBe(409)
  })

  it('transfers are not income or expense in the overview', async () => {
    const x = (await newUser('overview')).agent
    const a = await makeAccount(x, 'O-A', '1000.00')
    const b = await makeAccount(x, 'O-B', '0')
    await makeTx(x, a.id, '200.00', 'INCOME', { transactionDate: '2026-12-02' })
    await makeTx(x, a.id, '50.00', 'EXPENSE', { transactionDate: '2026-12-03' })
    await x.post(`${API}/transfers`).send({ sourceAccountId: a.id, destinationAccountId: b.id, amount: '700.00', transferDate: '2026-12-04' })
    const res = await x.get(`${API}/analytics/overview?from=2026-12-01&to=2026-12-31`)
    expect(res.body.income).toBe('200.00')
    expect(res.body.expenses).toBe('50.00')
    expect(res.body.totalBalance).toBe('1150.00') // transfers only move money between accounts
    const activity = await x.get(`${API}/analytics/accounts?from=2026-12-01&to=2026-12-31`)
    const rowB = activity.body.find((r: { name: string }) => r.name === 'O-B')
    expect(rowB).toMatchObject({ transfersIn: '700.00', transfersOut: '0.00', income: '0.00', balance: '700.00' })
  })
})
