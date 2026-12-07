import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, categoryId, makeAccount, makeTx, newUser, prisma, resetDb, type Agent } from './helpers.js'

let a: Agent
let b: Agent
let accountA: { id: string }
let accountA2: { id: string }
let txA: { id: string }
let goalId: string
let transferId: string
let ruleId: string
let budgetId: string
let categoryA: string

beforeAll(async () => {
  await resetDb()
  a = (await newUser('alice')).agent
  b = (await newUser('bob')).agent
  accountA = await makeAccount(a, 'Alice main', '1000.00')
  accountA2 = await makeAccount(a, 'Alice second', '0')
  txA = await makeTx(a, accountA.id, '10.00', 'EXPENSE')
  goalId = (await a.post(`${API}/goals`).send({ name: 'Trip', targetAmount: '500.00' })).body.id
  transferId = (
    await a.post(`${API}/transfers`).send({
      sourceAccountId: accountA.id,
      destinationAccountId: accountA2.id,
      amount: '5.00',
      transferDate: '2026-12-01',
    })
  ).body.id
  ruleId = (
    await a.post(`${API}/recurring-transactions`).send({
      accountId: accountA.id, title: 'Rent', amount: '100.00', type: 'EXPENSE', frequency: 'MONTHLY', startDate: '2026-12-01',
    })
  ).body.id
  const food = await categoryId(a, 'Food & groceries')
  budgetId = (await a.post(`${API}/budgets`).send({ categoryId: food, month: '2026-12', limitAmount: '50.00' })).body.id
  categoryA = (await a.post(`${API}/categories`).send({ name: 'Alice only', type: 'EXPENSE' })).body.id
})
afterAll(() => prisma.$disconnect())

describe('ownership: user B cannot see or change user A data (always 404)', () => {
  it('accounts', async () => {
    expect((await b.get(`${API}/accounts/${accountA.id}`)).status).toBe(404)
    expect((await b.patch(`${API}/accounts/${accountA.id}`).send({ name: 'hacked' })).status).toBe(404)
    expect((await b.delete(`${API}/accounts/${accountA.id}`)).status).toBe(404)
    expect((await b.get(`${API}/accounts`)).body).toEqual([])
  })

  it('transactions', async () => {
    expect((await b.get(`${API}/transactions/${txA.id}`)).status).toBe(404)
    expect((await b.patch(`${API}/transactions/${txA.id}`).send({ title: 'x' })).status).toBe(404)
    expect((await b.delete(`${API}/transactions/${txA.id}`)).status).toBe(404)
    const list = await b.get(`${API}/transactions`)
    expect(list.body.total).toBe(0)
  })

  it('goals and contributions', async () => {
    expect((await b.get(`${API}/goals/${goalId}`)).status).toBe(404)
    expect((await b.patch(`${API}/goals/${goalId}`).send({ name: 'x' })).status).toBe(404)
    expect((await b.post(`${API}/goals/${goalId}/contributions`).send({ amount: '1.00', contributionDate: '2026-12-01' })).status).toBe(404)
    expect((await b.delete(`${API}/goals/${goalId}`)).status).toBe(404)
  })

  it('transfers', async () => {
    expect((await b.delete(`${API}/transfers/${transferId}`)).status).toBe(404)
    expect((await b.get(`${API}/transfers`)).body.total).toBe(0)
  })

  it('recurring rules and budgets', async () => {
    expect((await b.patch(`${API}/recurring-transactions/${ruleId}`).send({ title: 'x' })).status).toBe(404)
    expect((await b.delete(`${API}/recurring-transactions/${ruleId}`)).status).toBe(404)
    expect((await b.patch(`${API}/budgets/${budgetId}`).send({ limitAmount: '1.00' })).status).toBe(404)
    expect((await b.delete(`${API}/budgets/${budgetId}`)).status).toBe(404)
  })

  it('categories: B cannot see or delete A custom category', async () => {
    const list = await b.get(`${API}/categories`)
    expect((list.body as { id: string }[]).some((c) => c.id === categoryA)).toBe(false)
    expect((await b.delete(`${API}/categories/${categoryA}`)).status).toBe(404)
  })

  it("B cannot use A's account or category when creating records", async () => {
    const tx = await b.post(`${API}/transactions`).send({
      accountId: accountA.id, amount: '1.00', type: 'EXPENSE', title: 'steal', transactionDate: '2026-12-01',
    })
    expect(tx.status).toBe(404)

    const bAccount = await makeAccount(b, 'Bob main', '100.00')
    const withForeignCategory = await b.post(`${API}/transactions`).send({
      accountId: bAccount.id, categoryId: categoryA, amount: '1.00', type: 'EXPENSE', title: 'x', transactionDate: '2026-12-01',
    })
    expect(withForeignCategory.status).toBe(404)

    const transferOut = await b.post(`${API}/transfers`).send({
      sourceAccountId: accountA.id, destinationAccountId: bAccount.id, amount: '1.00', transferDate: '2026-12-01',
    })
    expect(transferOut.status).toBe(404)
    const transferIn = await b.post(`${API}/transfers`).send({
      sourceAccountId: bAccount.id, destinationAccountId: accountA.id, amount: '1.00', transferDate: '2026-12-01',
    })
    expect(transferIn.status).toBe(404)

    // A's balances did not change
    expect((await a.get(`${API}/accounts/${accountA.id}`)).body.balance).toBe('985.00')
  })

  it('malformed ids give 404, not a server error', async () => {
    expect((await a.get(`${API}/accounts/not-a-uuid`)).status).toBe(404)
  })
})
