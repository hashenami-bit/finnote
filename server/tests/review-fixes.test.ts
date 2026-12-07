/** Behaviour changed after the code review (2026-12-07): goal statuses and resuming paused rules. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { API, makeAccount, newUser, prisma, resetDb } from './helpers.js'

beforeAll(resetDb)
afterAll(() => prisma.$disconnect())

async function makeGoal(agent: Awaited<ReturnType<typeof newUser>>['agent'], target = '1000') {
  const res = await agent.post(`${API}/goals`).send({ name: 'Bike', targetAmount: target })
  expect(res.status).toBe(201)
  return res.body.id as string
}

describe('goal status follows the user, not surprises', () => {
  it('a goal marked complete by hand stays complete when only its name is edited', async () => {
    const { agent } = await newUser('goal1')
    const id = await makeGoal(agent)
    await agent.patch(`${API}/goals/${id}`).send({ status: 'COMPLETED' }).expect(200)
    const res = await agent.patch(`${API}/goals/${id}`).send({ name: 'Road bike' })
    expect(res.body.status).toBe('COMPLETED')
  })

  it('an explicit "make active" is kept even when the target is reached', async () => {
    const { agent } = await newUser('goal2')
    const id = await makeGoal(agent, '100')
    const done = await agent
      .post(`${API}/goals/${id}/contributions`)
      .send({ amount: '100', contributionDate: '2026-12-01' })
    expect(done.body.status).toBe('COMPLETED')
    const res = await agent.patch(`${API}/goals/${id}`).send({ status: 'ACTIVE' })
    expect(res.body.status).toBe('ACTIVE')
  })

  it('raising the target re-opens a goal that was completed by its savings', async () => {
    const { agent } = await newUser('goal3')
    const id = await makeGoal(agent, '100')
    await agent
      .post(`${API}/goals/${id}/contributions`)
      .send({ amount: '100', contributionDate: '2026-12-01' })
    const res = await agent.patch(`${API}/goals/${id}`).send({ targetAmount: '500' })
    expect(res.body.status).toBe('ACTIVE')
  })
})

describe('resuming a paused recurring rule', () => {
  it('skips the dates missed while paused', async () => {
    const { agent } = await newUser('resume')
    const { id: accountId } = await makeAccount(agent, 'Main', '100000')
    const created = await agent.post(`${API}/recurring-transactions`).send({
      accountId,
      title: 'Gym',
      amount: '100',
      type: 'EXPENSE',
      frequency: 'MONTHLY',
      startDate: '2020-01-15',
    })
    expect(created.status).toBe(201)
    const id = created.body.id as string
    await agent.patch(`${API}/recurring-transactions/${id}`).send({ isActive: false }).expect(200)
    const resumed = await agent
      .patch(`${API}/recurring-transactions/${id}`)
      .send({ isActive: true })
    expect(resumed.status).toBe(200)
    const today = new Date()
    const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    expect(resumed.body.nextExecutionDate >= todayIso).toBe(true)
    // Running now posts at most the one payment due today, not years of missed ones
    const run = await agent.post(`${API}/recurring-transactions/run`)
    expect(run.body.created).toBeLessThanOrEqual(1)
  })
})
