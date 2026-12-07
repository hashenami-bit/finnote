import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, newUser, prisma, resetDb, type Agent } from './helpers.js'

let u: Agent

beforeAll(async () => {
  await resetDb()
  u = (await newUser('goal')).agent
})
afterAll(() => prisma.$disconnect())

const newGoal = async (target = '100.00') =>
  (await u.post(`${API}/goals`).send({ name: 'Laptop', targetAmount: target, targetDate: '2027-06-01' })).body as { id: string }
const contribute = (id: string, amount: string, date = '2026-12-01') =>
  u.post(`${API}/goals/${id}/contributions`).send({ amount, contributionDate: date })

describe('savings goals', () => {
  it('creates a goal with 0 saved and validates input', async () => {
    const res = await u.post(`${API}/goals`).send({ name: 'Phone', targetAmount: '250.00' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ savedAmount: '0.00', progressPercent: 0, status: 'ACTIVE', targetDate: null })
    expect((await u.post(`${API}/goals`).send({ name: 'Bad', targetAmount: '0' })).status).toBe(400)
  })

  it('contributions add up exactly and progress is calculated', async () => {
    const goal = await newGoal('100.00')
    await contribute(goal.id, '0.10')
    const res = await contribute(goal.id, '0.20')
    expect(res.status).toBe(201)
    expect(res.body.savedAmount).toBe('0.30')
    expect(res.body.progressPercent).toBe(0.3)
    expect(res.body.status).toBe('ACTIVE')
  })

  it('completes automatically when saved reaches the target', async () => {
    const goal = await newGoal('100.00')
    await contribute(goal.id, '60.00')
    const done = await contribute(goal.id, '40.00')
    expect(done.body.status).toBe('COMPLETED')
    expect(done.body.progressPercent).toBe(100)
  })

  it('goes back to ACTIVE when a contribution is deleted', async () => {
    const goal = await newGoal('100.00')
    await contribute(goal.id, '100.00')
    const detail = await u.get(`${API}/goals/${goal.id}`)
    expect(detail.body.status).toBe('COMPLETED')
    const contributionId = detail.body.contributions[0].id
    const res = await u.delete(`${API}/goals/${goal.id}/contributions/${contributionId}`)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ status: 'ACTIVE', savedAmount: '0.00' })
  })

  it('returns contributions newest first on GET /:id, and none in the list', async () => {
    const goal = await newGoal('1000.00')
    await contribute(goal.id, '1.00', '2026-01-01')
    await contribute(goal.id, '2.00', '2026-03-01')
    await contribute(goal.id, '3.00', '2026-02-01')
    const detail = await u.get(`${API}/goals/${goal.id}`)
    expect(detail.body.contributions.map((c: { amount: string }) => c.amount)).toEqual(['2.00', '3.00', '1.00'])
    const list = await u.get(`${API}/goals`)
    const row = list.body.find((g: { id: string }) => g.id === goal.id)
    expect(row.savedAmount).toBe('6.00')
    expect(row.contributions).toBeUndefined()
  })

  it('rejects contributions to an archived goal (422) but allows them after re-activating', async () => {
    const goal = await newGoal('100.00')
    expect((await u.patch(`${API}/goals/${goal.id}`).send({ status: 'ARCHIVED' })).body.status).toBe('ARCHIVED')
    const res = await contribute(goal.id, '5.00')
    expect(res.status).toBe(422)
    await u.patch(`${API}/goals/${goal.id}`).send({ status: 'ACTIVE' })
    expect((await contribute(goal.id, '5.00')).status).toBe(201)
  })

  it('changing the target re-evaluates the status; description survives a PATCH', async () => {
    const goal = (await u.post(`${API}/goals`).send({ name: 'Bike', targetAmount: '100.00', description: 'for work' })).body
    await contribute(goal.id, '100.00')
    const raised = await u.patch(`${API}/goals/${goal.id}`).send({ targetAmount: '200.00' })
    expect(raised.body.status).toBe('ACTIVE')
    expect(raised.body.description).toBe('for work')
    const lowered = await u.patch(`${API}/goals/${goal.id}`).send({ targetAmount: '50.00' })
    expect(lowered.body.status).toBe('COMPLETED')
  })

  it('concurrent contributions never lose the completed status', async () => {
    const goal = await newGoal('100.00')
    await Promise.all([contribute(goal.id, '50.00'), contribute(goal.id, '50.00')])
    const detail = await u.get(`${API}/goals/${goal.id}`)
    expect(detail.body.savedAmount).toBe('100.00')
    expect(detail.body.status).toBe('COMPLETED')
  })

  it('deleting a goal removes its contributions; unknown contribution id gives 404', async () => {
    const goal = await newGoal('100.00')
    await contribute(goal.id, '5.00')
    expect((await u.delete(`${API}/goals/${goal.id}/contributions/${goal.id}`)).status).toBe(404)
    expect((await u.delete(`${API}/goals/${goal.id}`)).status).toBe(204)
    expect(await prisma.savingsContribution.count({ where: { goalId: goal.id } })).toBe(0)
  })
})
