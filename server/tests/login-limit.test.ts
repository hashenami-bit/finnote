/**
 * Login lockout (D-19): when the shared 20-per-email bucket is full, each network still gets
 * one try, up to MAX_LOCKOUT_PASSES networks. The real limiters run in front of a stand-in
 * login handler, so no database is needed. Limiters are off in tests, so this file turns them on.
 */
import express from 'express'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { env } from '../src/config/env.js'
import {
  MAX_LOCKOUT_PASSES,
  authLimiter,
  loginEmailIpLimiter,
  loginEmailLimiter,
} from '../src/middleware/rate-limit.js'

const app = express()
app.set('trust proxy', 'loopback') // req.ip comes from the X-Forwarded-For header below
app.use(express.json())
app.post('/login', authLimiter, loginEmailIpLimiter, loginEmailLimiter, (req, res) => {
  res.status(req.body.password === 'right' ? 200 : 401).json({})
})

const login = (ip: string, email: string, password = 'wrong') =>
  request(app).post('/login').set('X-Forwarded-For', ip).send({ email, password })

const before = env.NODE_ENV
beforeAll(() => {
  env.NODE_ENV = 'development'
})
afterAll(() => {
  env.NODE_ENV = before
})

describe('login lockout', () => {
  it('a full shared bucket no longer locks the owner out, and extra tries are capped', async () => {
    const email = `victim-${Date.now()}@example.com`
    // Two attacker IPs fill the shared bucket (10 each is the per-IP limit).
    for (const ip of ['203.0.113.1', '203.0.113.2']) {
      for (let i = 0; i < 10; i++) expect((await login(ip, email)).status).toBe(401)
    }
    // A third network gets exactly one try, then the usual 429.
    expect((await login('203.0.113.3', email)).status).toBe(401)
    const blocked = await login('203.0.113.3', email)
    expect(blocked.status).toBe(429)
    expect(blocked.body.error.code).toBe('RATE_LIMITED')

    // The owner, from their own network, can still log in.
    const owner = await login('198.51.100.7', email, 'right')
    expect(owner.status).toBe(200)
    expect(owner.headers['retry-after']).toBeUndefined()

    // 2 passes used so far; the rest of the allowance, then every new network gets 429.
    for (let n = 0; n < MAX_LOCKOUT_PASSES - 2; n++) {
      expect((await login(`192.0.2.${n + 1}`, email)).status).toBe(401)
    }
    expect((await login('192.0.2.200', email)).status).toBe(429)
  })
})
