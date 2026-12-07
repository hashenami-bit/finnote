import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, app, newAgent, newUser, prisma, resetDb } from './helpers.js'

beforeAll(resetDb)
afterAll(() => prisma.$disconnect())

describe('auth', () => {
  it('registers a user, logs them in (cookie) and returns the profile on /me', async () => {
    const agent = newAgent()
    const res = await agent
      .post(`${API}/auth/register`)
      .send({ name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'Passw0rd123' })
    expect(res.status).toBe(201)
    expect(res.body.user.email).toBe('ada@example.com') // lower-cased
    expect(res.body.user.passwordHash).toBeUndefined()
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly/i)

    const me = await agent.get(`${API}/auth/me`)
    expect(me.status).toBe(200)
    expect(me.body.user.name).toBe('Ada Lovelace')
  })

  it('rejects a duplicate email with 409', async () => {
    const res = await newAgent()
      .post(`${API}/auth/register`)
      .send({ name: 'Other Ada', email: 'ada@example.com', password: 'Passw0rd123' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('CONFLICT')
  })

  it('rejects weak passwords with 400 and field details', async () => {
    const res = await newAgent()
      .post(`${API}/auth/register`)
      .send({ name: 'Weak', email: 'weak@example.com', password: 'short' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.details[0].path).toBe('password')
  })

  it('wrong password and unknown email give 401 with the SAME message', async () => {
    const wrongPassword = await newAgent().post(`${API}/auth/login`).send({ email: 'ada@example.com', password: 'WrongPass1' })
    const unknownEmail = await newAgent().post(`${API}/auth/login`).send({ email: 'nobody@example.com', password: 'WrongPass1' })
    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message)
    expect(wrongPassword.body.error.code).toBe(unknownEmail.body.error.code)
  })

  it('logs in with the right password', async () => {
    const agent = newAgent()
    const res = await agent.post(`${API}/auth/login`).send({ email: 'ada@example.com', password: 'Passw0rd123' })
    expect(res.status).toBe(200)
    expect((await agent.get(`${API}/auth/me`)).status).toBe(200)
  })

  it('logout invalidates the session on the server (old cookie stops working)', async () => {
    // Capture the raw cookie so we can replay it after logout.
    const login = await newAgent().post(`${API}/auth/login`).send({ email: 'ada@example.com', password: 'Passw0rd123' })
    const raw = (login.headers['set-cookie'] as unknown as string[])[0]!.split(';')[0]!

    const out = await request(app).post(`${API}/auth/logout`).set('X-Requested-With', 'FINNOTE').set('Cookie', raw)
    expect(out.status).toBe(204)
    const replay = await request(app).get(`${API}/auth/me`).set('Cookie', raw)
    expect(replay.status).toBe(401)
  })

  it('changes the password: old one stops working, new one works', async () => {
    const { agent, email, password } = await newUser('pw')
    const bad = await agent.post(`${API}/auth/change-password`).send({ currentPassword: 'NotRight123', newPassword: 'NewPassw0rd1' })
    expect(bad.status).toBe(400)

    const ok = await agent.post(`${API}/auth/change-password`).send({ currentPassword: password, newPassword: 'NewPassw0rd1' })
    expect(ok.status).toBe(204)
    expect((await newAgent().post(`${API}/auth/login`).send({ email, password })).status).toBe(401)
    expect((await newAgent().post(`${API}/auth/login`).send({ email, password: 'NewPassw0rd1' })).status).toBe(200)
  })

  it('blocks state-changing requests without the CSRF header (403)', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'ada@example.com', password: 'Passw0rd123' })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('CSRF_REJECTED')
  })

  it('blocks a foreign Origin (403)', async () => {
    const res = await request(app)
      .post(`${API}/auth/login`)
      .set('X-Requested-With', 'FINNOTE')
      .set('Origin', 'https://evil.example')
      .send({ email: 'ada@example.com', password: 'Passw0rd123' })
    expect(res.status).toBe(403)
  })

  it('returns 401 for every protected route without a session', async () => {
    for (const path of ['/auth/me', '/accounts', '/transactions', '/transfers', '/goals', '/budgets?month=2026-12', '/recurring-transactions', '/categories', '/analytics/trends']) {
      const res = await request(app).get(`${API}${path}`)
      expect(res.status, path).toBe(401)
      expect(res.body.error.code).toBe('UNAUTHENTICATED')
    }
  })

  it('returns 401 for an expired session', async () => {
    const { agent, id } = await newUser('expired')
    await prisma.session.updateMany({ where: { userId: id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await agent.get(`${API}/auth/me`)).status).toBe(401)
  })
})
