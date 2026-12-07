import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, categoryId, makeAccount, makeTx, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent
let acc: { id: string }
let food: string

beforeAll(async () => {
  await resetDb()
  u = (await newUser('budget')).agent
  acc = await makeAccount(u, 'Budget account', '1000.00')
  food = await categoryId(u, 'Food & groceries')
})
afterAll(() => prisma.$disconnect())

describe('budgets', () => {
  it('spent counts only expenses of that category in that month', async () => {
    const created = await u.post(`${API}/budgets`).send({ categoryId: food, month: '2026-11', limitAmount: '100.00' })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ month: '2026-11', spentAmount: '0.00', remainingAmount: '100.00', usedPercent: 0 })

    await makeTx(u, acc.id, '30.10', 'EXPENSE', { categoryId: food, transactionDate: '2026-11-01' })
    await makeTx(u, acc.id, '20.20', 'EXPENSE', { categoryId: food, transactionDate: '2026-11-30' })
    await makeTx(u, acc.id, '99.00', 'EXPENSE', { categoryId: food, transactionDate: '2026-10-31' }) // other month
    await makeTx(u, acc.id, '99.00', 'EXPENSE', { categoryId: food, transactionDate: '2026-12-01' }) // other month
    await makeTx(u, acc.id, '99.00', 'EXPENSE', { categoryId: await categoryId(u, 'Transport'), transactionDate: '2026-11-10' })
    await makeTx(u, acc.id, '99.00', 'EXPENSE', { transactionDate: '2026-11-10' }) // no category

    const list = await u.get(`${API}/budgets?month=2026-11`)
    expect(list.body).toHaveLength(1)
    expect(list.body[0]).toMatchObject({ spentAmount: '50.30', remainingAmount: '49.70', usedPercent: 50.3 })
    expect((await u.get(`${API}/budgets?month=2026-10`)).body).toHaveLength(0)
  })

  it('shows negative remaining when over budget and caps the percent at 999', async () => {
    const cat = await categoryId(u, 'Transport')
    await u.post(`${API}/budgets`).send({ categoryId: cat, month: '2026-09', limitAmount: '1.00' })
    await makeTx(u, acc.id, '50.00', 'EXPENSE', { categoryId: cat, transactionDate: '2026-09-10' })
    const row = (await u.get(`${API}/budgets?month=2026-09`)).body[0]
    expect(row.remainingAmount).toBe('-49.00')
    expect(row.usedPercent).toBe(999)
  })

  it('rejects duplicates (409), income categories (400) and bad months (400)', async () => {
    expect((await u.post(`${API}/budgets`).send({ categoryId: food, month: '2026-11', limitAmount: '5.00' })).status).toBe(409)
    const salary = await categoryId(u, 'Salary')
    const income = await u.post(`${API}/budgets`).send({ categoryId: salary, month: '2026-11', limitAmount: '5.00' })
    expect(income.status).toBe(400)
    expect(income.body.error.details[0].path).toBe('categoryId')
    expect((await u.post(`${API}/budgets`).send({ categoryId: food, month: '2026-13', limitAmount: '5.00' })).status).toBe(400)
    expect((await u.get(`${API}/budgets`)).status).toBe(400)
  })

  it('updates the limit and deletes', async () => {
    const list = await u.get(`${API}/budgets?month=2026-11`)
    const id = list.body[0].id
    const updated = await u.patch(`${API}/budgets/${id}`).send({ limitAmount: '200.00' })
    expect(updated.body).toMatchObject({ limitAmount: '200.00', remainingAmount: '149.70' })
    expect((await u.delete(`${API}/budgets/${id}`)).status).toBe(204)
    expect((await u.get(`${API}/budgets?month=2026-11`)).body).toHaveLength(0)
  })
})
