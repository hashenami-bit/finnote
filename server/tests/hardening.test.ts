/**
 * Tests for the protections added after the security audit (2026-12-07):
 * session rotation, absolute session lifetime, CSV memory limit, analytics range limit,
 * pagination cap and per-user resource caps.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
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
