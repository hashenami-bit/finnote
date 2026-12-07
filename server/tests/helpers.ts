import request from 'supertest'
import { expect } from 'vitest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'

export const app = createApp()
export const API = '/api/v1'
export { prisma }

export type Agent = ReturnType<typeof request.agent>

let counter = 0

/** Removes all users and everything they own. Built-in categories (user_id NULL) are kept. */
export async function resetDb() {
  await prisma.transfer.deleteMany()
  await prisma.transaction.deleteMany()
  await prisma.user.deleteMany() // cascades to sessions, accounts, goals, budgets, recurring, own categories
}

/** A browser-like client: it stores the session cookie and always sends the CSRF header. */
export function newAgent(): Agent {
  return request.agent(app).set('X-Requested-With', 'FINNOTE')
}

export async function newUser(label = 'user'): Promise<{ agent: Agent; email: string; password: string; id: string }> {
  const email = `${label}${++counter}-${Date.now()}@example.com`
  const password = 'Passw0rd123'
  const agent = newAgent()
  const res = await agent.post(`${API}/auth/register`).send({ name: `Test ${label}`, email, password })
  expect(res.status).toBe(201)
  return { agent, email, password, id: res.body.user.id as string }
}

export async function makeAccount(agent: Agent, name: string, openingBalance = '0', type = 'BANK') {
  const res = await agent.post(`${API}/accounts`).send({ name, type, openingBalance })
  expect(res.status).toBe(201)
  return res.body as { id: string; name: string; balance: string }
}

export async function categoryId(agent: Agent, name: string): Promise<string> {
  const res = await agent.get(`${API}/categories`)
  const found = (res.body as { id: string; name: string }[]).find((c) => c.name === name)
  if (!found) throw new Error(`category ${name} not found`)
  return found.id
}

export async function makeTx(
  agent: Agent,
  accountId: string,
  amount: string,
  type: 'INCOME' | 'EXPENSE',
  extra: Record<string, unknown> = {},
) {
  const res = await agent
    .post(`${API}/transactions`)
    .send({ accountId, amount, type, title: `${type} ${amount}`, transactionDate: '2026-12-01', ...extra })
  expect(res.status).toBe(201)
  return res.body as { id: string }
}

export async function balanceOf(agent: Agent, accountId: string): Promise<string> {
  const res = await agent.get(`${API}/accounts/${accountId}`)
  return res.body.balance as string
}
