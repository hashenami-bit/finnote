/**
 * Tests for the protections added after the security audit (2026-12-07):
 * session rotation, absolute session lifetime, CSV memory limit, analytics range limit,
 * pagination cap and per-user resource caps.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env } from '../src/config/env.js'
import { withExportSlot } from '../src/services/transactions-csv.service.js'
import { MAX_CONTRIBUTIONS } from '../src/services/goals.service.js'
import { MAX_TRANSACTIONS, USER_CAPS } from '../src/services/transactions.service.js'
import { API, makeAccount, newAgent, newUser, prisma, resetDb } from './helpers.js'

beforeAll(resetDb)
afterAll(() => prisma.$disconnect())

describe('session hardening', () => {
  it('changing the password replaces the current session token too', async () => {
    const { agent, email, password } = await newUser('rotate')
    // A second client holding a copy of the old cookie (e.g. a stolen cookie)
    const thief = newAgent()
    await thief.post(`${API}/auth/login`).send({ email, password }).expect(200)

    const res = await agent
      .post(`${API}/auth/change-password`)
      .send({ currentPassword: password, newPassword: 'NewPassw0rd456' })
    expect(res.status).toBe(204)
    expect(res.headers['set-cookie']?.[0]).toMatch(/finnote_session=/) // fresh cookie issued

    await agent.get(`${API}/auth/me`).expect(200) // the user stays logged in
    await thief.get(`${API}/auth/me`).expect(401) // every old token is dead
  })

  it('changing the email needs the current password and rotates the session', async () => {
    const { agent, password } = await newUser('email')
    await agent.patch(`${API}/auth/profile`).send({ email: 'new-address@example.com' }).expect(400)
    const res = await agent
      .patch(`${API}/auth/profile`)
      .send({ email: 'new-address@example.com', currentPassword: password })
    expect(res.status).toBe(200)
    expect(res.headers['set-cookie']?.[0]).toMatch(/finnote_session=/)
    await agent.get(`${API}/auth/me`).expect(200)
  })

  it('ends a session 30 days after login even if it was used recently', async () => {
    const { agent, id } = await newUser('old')
    await prisma.session.updateMany({
      where: { userId: id },
      data: { createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000), lastSeenAt: new Date() },
    })
    const res = await agent.get(`${API}/auth/me`)
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('SESSION_EXPIRED')
  })
})

describe('resource limits', () => {
  it('stops parsing a CSV that is only line breaks (no memory blow-up)', async () => {
    const { agent } = await newUser('csv')
    const body = 'date,title,amount,type,account,category,description\n' + '\n'.repeat(500_000)
    const res = await agent.post(`${API}/transactions/import`).set('Content-Type', 'text/csv').send(body)
    expect(res.status).toBe(400)
    expect(res.body.error.message).toMatch(/Too many rows/)
  })

  it('rejects analytics ranges longer than 10 years and dates outside 1900-2100', async () => {
    const { agent } = await newUser('range')
    const long = await agent.get(`${API}/analytics/income-expenses?from=2000-01-01&to=2026-12-31`)
    expect(long.status).toBe(400)
    const silly = await agent.get(`${API}/analytics/overview?from=0001-01-01&to=0001-12-31`)
    expect(silly.status).toBe(400)
    const ok = await agent.get(`${API}/analytics/overview?from=2017-01-01&to=2026-12-31`)
    expect(ok.status).toBe(200)
  })

  it('caps the page number', async () => {
    const { agent } = await newUser('page')
    await agent.get(`${API}/transactions?page=999999999999`).expect(400)
    await agent.get(`${API}/transactions?page=10000`).expect(200)
  })

  it('allows at most 50 accounts per user', async () => {
    const { agent, id } = await newUser('cap')
    await prisma.account.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({ userId: id, name: `Acc ${i}`, type: 'CASH' as const })),
    })
    const res = await agent.post(`${API}/accounts`).send({ name: 'One too many', type: 'CASH' })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('LIMIT_REACHED')
  })

  it('allows at most 50 recurring rules per user', async () => {
    const { agent, id } = await newUser('rules')
    const { id: accountId } = await makeAccount(agent, 'Main')
    await prisma.recurringTransaction.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        userId: id,
        accountId,
        title: `Rule ${i}`,
        amount: '1.00',
        type: 'EXPENSE' as const,
        frequency: 'MONTHLY' as const,
        startDate: new Date('2026-01-01T00:00:00Z'),
        nextExecutionDate: new Date('2026-01-01T00:00:00Z'),
      })),
    })
    const res = await agent.post(`${API}/recurring-transactions`).send({
      accountId,
      title: 'Too many',
      amount: '1',
      type: 'EXPENSE',
      frequency: 'MONTHLY',
      startDate: '2026-01-01',
    })
    expect(res.status).toBe(422)
  })
})

/** Inserts n plain rows straight into the database (fast set-up for the limit tests). */
async function fill(userId: string, accountId: string, n: number, type: 'INCOME' | 'EXPENSE' = 'EXPENSE') {
  for (let done = 0; done < n; done += 2000) {
    await prisma.transaction.createMany({
      data: Array.from({ length: Math.min(2000, n - done) }, () => ({
        userId,
        accountId,
        title: 'Seed',
        amount: '1.00',
        type,
        transactionDate: new Date('2020-01-01T00:00:00Z'),
      })),
    })
  }
}

const CSV_HEAD = 'date,title,amount,type,account,category,description\n'

describe('transaction limit per user (D-19)', () => {
  it('caps import and single create, all or nothing', async () => {
    const { agent, id } = await newUser('txcap')
    const { id: accountId } = await makeAccount(agent, 'Main')
    await fill(id, accountId, MAX_TRANSACTIONS - 1)

    const two = CSV_HEAD + '2026-03-01,A,1,EXPENSE,Main,,\n2026-03-02,B,1,EXPENSE,Main,,\n'
    const refused = await agent.post(`${API}/transactions/import`).set('Content-Type', 'text/csv').send(two)
    expect(refused.status).toBe(422)
    expect(refused.body.error.code).toBe('LIMIT_REACHED')
    expect(refused.body.error.message).toMatch(/Only 1 more/)
    expect(await prisma.transaction.count({ where: { userId: id } })).toBe(MAX_TRANSACTIONS - 1)

    const one = CSV_HEAD + '2026-03-01,A,1,EXPENSE,Main,,\n'
    const ok = await agent.post(`${API}/transactions/import`).set('Content-Type', 'text/csv').send(one)
    expect(ok.status).toBe(200)
    expect(ok.body.imported).toBe(1)

    const create = await agent
      .post(`${API}/transactions`)
      .send({ accountId, amount: '1', type: 'EXPENSE', title: 'One more', transactionDate: '2026-03-03' })
    expect(create.status).toBe(422)
    expect(create.body.error.code).toBe('LIMIT_REACHED')

    // A file with only rows that already exist adds nothing, so it still works at the limit.
    const dupes = CSV_HEAD + '2020-01-01,Seed,1.00,EXPENSE,Main,,\n'
    const dupRes = await agent.post(`${API}/transactions/import`).set('Content-Type', 'text/csv').send(dupes)
    expect(dupRes.status).toBe(200)
    expect(dupRes.body).toMatchObject({ imported: 0, duplicates: 1 })
  })

  it('recurring run posts only what fits, and a run with nothing due still answers 200', async () => {
    const { agent, id } = await newUser('runcap')
    const { id: accountId } = await makeAccount(agent, 'Main')
    await fill(id, accountId, MAX_TRANSACTIONS - 3)
    const rule = await prisma.recurringTransaction.create({
      data: {
        userId: id,
        accountId,
        title: 'Weekly',
        amount: '1.00',
        type: 'EXPENSE',
        frequency: 'WEEKLY',
        startDate: new Date('2025-01-06T00:00:00Z'),
        nextExecutionDate: new Date('2025-01-06T00:00:00Z'),
      },
    })

    const first = await agent.post(`${API}/recurring-transactions/run`)
    expect(first.status).toBe(200)
    expect(first.body.created).toBe(3)
    const after = await prisma.recurringTransaction.findUniqueOrThrow({ where: { id: rule.id } })
    expect(after.nextExecutionDate.toISOString().slice(0, 10)).toBe('2025-01-27') // the 4th date stays due

    const second = await agent.post(`${API}/recurring-transactions/run`)
    expect(second.status).toBe(422)
    expect(second.body.error.code).toBe('LIMIT_REACHED')

    // An ended rule has nothing due: the run must not be refused just because the user is at the limit.
    await prisma.recurringTransaction.update({ where: { id: rule.id }, data: { isActive: false } })
    await prisma.recurringTransaction.create({
      data: {
        userId: id,
        accountId,
        title: 'Ended',
        amount: '1.00',
        type: 'EXPENSE',
        frequency: 'MONTHLY',
        startDate: new Date('2024-01-01T00:00:00Z'),
        endDate: new Date('2024-01-01T00:00:00Z'),
        nextExecutionDate: new Date('2024-02-01T00:00:00Z'),
      },
    })
    const empty = await agent.post(`${API}/recurring-transactions/run`)
    expect(empty.status).toBe(200)
    expect(empty.body.created).toBe(0)
  })

  it('refuses an export with more rows than the limit, but filters can narrow it', async () => {
    const { agent, id } = await newUser('bigexport')
    const { id: accountId } = await makeAccount(agent, 'Main')
    await fill(id, accountId, MAX_TRANSACTIONS + 1)
    const tooBig = await agent.get(`${API}/transactions/export`)
    expect(tooBig.status).toBe(422)
    expect(tooBig.body.error.code).toBe('EXPORT_TOO_LARGE')
    const narrowed = await agent.get(`${API}/transactions/export?type=INCOME`)
    expect(narrowed.status).toBe(200)
  })

  it('runs one export per user at a time', async () => {
    let release!: () => void
    const running = withExportSlot('user-a', () => new Promise<void>((r) => (release = r)))
    await expect(withExportSlot('user-a', async () => 'second')).rejects.toMatchObject({ status: 429 })
    await expect(withExportSlot('user-b', async () => 'other user')).resolves.toBe('other user')
    release()
    await running
    await expect(withExportSlot('user-a', async () => 'again')).resolves.toBe('again')
  })

  it('refuses new transactions when the database is near the plan size', async () => {
    const { agent } = await newUser('full')
    const { id: accountId } = await makeAccount(agent, 'Main')
    const before = env.DB_ROW_LIMIT
    env.DB_ROW_LIMIT = 1 // the test database always holds more than 1 row (built-in categories, users...)
    try {
      const res = await agent
        .post(`${API}/transactions`)
        .send({ accountId, amount: '1', type: 'EXPENSE', title: 'No room', transactionDate: '2026-03-03' })
      expect(res.status).toBe(503)
      expect(res.body.error.code).toBe('STORAGE_FULL')
      // Nothing due: the run is not refused, because nothing would be stored.
      const run = await agent.post(`${API}/recurring-transactions/run`)
      expect(run.status).toBe(200)
      expect(run.body.created).toBe(0)
    } finally {
      env.DB_ROW_LIMIT = before
    }
  })

  it('caps contributions per goal', async () => {
    const { agent } = await newUser('contrib')
    const goal = await agent.post(`${API}/goals`).send({ name: 'Car', targetAmount: '100000000' })
    expect(goal.status).toBe(201)
    await prisma.savingsContribution.createMany({
      data: Array.from({ length: MAX_CONTRIBUTIONS }, () => ({
        goalId: goal.body.id as string,
        amount: '1.00',
        contributionDate: new Date('2026-01-01T00:00:00Z'),
      })),
    })
    const res = await agent
      .post(`${API}/goals/${goal.body.id}/contributions`)
      .send({ amount: '1', contributionDate: '2026-01-02' })
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('LIMIT_REACHED')
  })

  it('caps transfers, categories and goals per user', async () => {
    const { agent, id } = await newUser('caps')
    const a = await makeAccount(agent, 'A', '100')
    const b = await makeAccount(agent, 'B')
    await prisma.transfer.createMany({
      data: Array.from({ length: USER_CAPS.transfers }, () => ({
        userId: id,
        sourceAccountId: a.id,
        destinationAccountId: b.id,
        amount: '0.01',
        transferDate: new Date('2026-01-01T00:00:00Z'),
      })),
    })
    const transfer = await agent
      .post(`${API}/transfers`)
      .send({ sourceAccountId: b.id, destinationAccountId: a.id, amount: '1', transferDate: '2026-12-01' })
    expect(transfer.status).toBe(422)
    expect(transfer.body.error.code).toBe('LIMIT_REACHED')

    await prisma.category.createMany({
      data: Array.from({ length: USER_CAPS.categories }, (_, i) => ({ userId: id, name: `Cat ${i}`, type: 'EXPENSE' as const })),
    })
    const category = await agent.post(`${API}/categories`).send({ name: 'One more', type: 'EXPENSE' })
    expect(category.status).toBe(422)

    await prisma.savingsGoal.createMany({
      data: Array.from({ length: USER_CAPS.goals }, (_, i) => ({ userId: id, name: `Goal ${i}`, targetAmount: '10.00' })),
    })
    const goal = await agent.post(`${API}/goals`).send({ name: 'One more', targetAmount: '10' })
    expect(goal.status).toBe(422)
  })
})
