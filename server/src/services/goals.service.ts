import type { z } from 'zod'
import type { createContributionSchema, createGoalSchema, updateGoalSchema } from '@finnote/shared'
import { Prisma, type GoalStatus, type SavingsGoal } from '../generated/prisma/client.js'
import { parseDate } from '../lib/dates.js'
import { Decimal } from '../lib/money.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, notFound } from '../utils/http-error.js'
import { toGoalDto } from './serializers.js'
import { assertStorageRoom, assertUserCap } from './transactions.service.js'

type CreateInput = z.output<typeof createGoalSchema>
type UpdateInput = z.output<typeof updateGoalSchema>
type ContributionInput = z.output<typeof createContributionSchema>

const newestFirst = [{ contributionDate: 'desc' }, { createdAt: 'desc' }] as const

export async function listGoals(userId: string) {
  const goals = await prisma.savingsGoal.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
  const sums = await prisma.savingsContribution.groupBy({
    by: ['goalId'],
    where: { goal: { userId } },
    _sum: { amount: true },
  })
  const savedByGoal = new Map(sums.map((s) => [s.goalId, s._sum.amount ?? new Decimal(0)]))
  return goals.map((g) => toGoalDto(g, savedByGoal.get(g.id) ?? new Decimal(0)))
}

/** One goal with all its contributions (newest first). */
export async function getGoal(userId: string, id: string) {
  const goal = await prisma.savingsGoal.findFirst({
    where: { id, userId },
    include: { contributions: { orderBy: [...newestFirst] } },
  })
  if (!goal) throw notFound('Goal')
  const saved = goal.contributions.reduce((sum, c) => sum.plus(c.amount), new Decimal(0))
  return toGoalDto(goal, saved, goal.contributions)
}

export async function createGoal(userId: string, input: CreateInput) {
  const goal = await prisma.$transaction(async (tx) => {
    await assertUserCap(tx, userId, 'goals', () => tx.savingsGoal.count({ where: { userId } }))
    return tx.savingsGoal.create({
      data: {
        userId,
        name: input.name,
        targetAmount: input.targetAmount,
        targetDate: input.targetDate ? parseDate(input.targetDate) : null,
        description: input.description,
      },
    })
  })
  return toGoalDto(goal, new Decimal(0))
}

async function savedAmount(tx: Prisma.TransactionClient, goalId: string): Promise<Decimal> {
  const sum = await tx.savingsContribution.aggregate({ where: { goalId }, _sum: { amount: true } })
  return sum._sum.amount ?? new Decimal(0)
}

/** Locks the goal row so two parallel contributions cannot both miss the "completed" check. */
async function lockOwnGoal(tx: Prisma.TransactionClient, userId: string, id: string): Promise<SavingsGoal> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM savings_goals WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`
  if (rows.length === 0) throw notFound('Goal')
  return tx.savingsGoal.findUniqueOrThrow({ where: { id } })
}

/**
 * Automatic status rules (ARCHIVED is never changed automatically):
 * - an ACTIVE goal becomes COMPLETED when money or a lower target makes saved >= target;
 * - a COMPLETED goal re-opens only when money removal or a higher target makes saved < target
 *   (`wasReached` = saved >= target before the change, so a goal the user marked complete
 *   by hand is never re-opened just because they edited its name).
 */
function autoStatus(status: GoalStatus, saved: Decimal, target: Decimal, wasReached: boolean): GoalStatus {
  if (status === 'ACTIVE' && saved.gte(target)) return 'COMPLETED'
  if (status === 'COMPLETED' && wasReached && saved.lt(target)) return 'ACTIVE'
  return status
}

export async function updateGoal(userId: string, id: string, input: UpdateInput) {
  await prisma.$transaction(async (tx) => {
    const goal = await lockOwnGoal(tx, userId, id)
    const target = input.targetAmount !== undefined ? new Decimal(input.targetAmount) : goal.targetAmount
    const saved = await savedAmount(tx, id)
    // A status the user sends is always kept. Otherwise only a changed target can change it.
    const targetChanged = input.targetAmount !== undefined && !target.eq(goal.targetAmount)
    const status =
      input.status ??
      (targetChanged ? autoStatus(goal.status, saved, target, saved.gte(goal.targetAmount)) : goal.status)
    await tx.savingsGoal.update({
      where: { id },
      data: {
        status,
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.targetAmount !== undefined ? { targetAmount: input.targetAmount } : {}),
        ...(input.targetDate !== undefined ? { targetDate: input.targetDate ? parseDate(input.targetDate) : null } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    })
  })
  return getGoal(userId, id)
}

export async function deleteGoal(userId: string, id: string) {
  const goal = await prisma.savingsGoal.findFirst({ where: { id, userId }, select: { id: true } })
  if (!goal) throw notFound('Goal')
  await prisma.savingsGoal.delete({ where: { id } }) // contributions are deleted by the database (cascade)
}

/** Per-goal limit; the goal row is locked (FOR UPDATE) while counting, so parallel adds cannot pass it. */
export const MAX_CONTRIBUTIONS = 1000

export async function addContribution(userId: string, goalId: string, input: ContributionInput) {
  await prisma.$transaction(async (tx) => {
    const goal = await lockOwnGoal(tx, userId, goalId)
    if (goal.status === 'ARCHIVED') {
      throw new HttpError(422, 'GOAL_ARCHIVED', 'This goal is archived. Re-activate it to add money')
    }
    // The goal page lists every contribution, so their number is capped (D-19).
    if ((await tx.savingsContribution.count({ where: { goalId } })) >= MAX_CONTRIBUTIONS) {
      throw new HttpError(422, 'LIMIT_REACHED', `A goal can have at most ${MAX_CONTRIBUTIONS} contributions`)
    }
    await assertStorageRoom(tx)
    await tx.savingsContribution.create({
      data: {
        goalId,
        amount: input.amount,
        contributionDate: parseDate(input.contributionDate),
        description: input.description,
      },
    })
    const status = autoStatus(goal.status, await savedAmount(tx, goalId), goal.targetAmount, true)
    if (status !== goal.status) await tx.savingsGoal.update({ where: { id: goalId }, data: { status } })
  })
  return getGoal(userId, goalId)
}

export async function deleteContribution(userId: string, goalId: string, contributionId: string) {
  await prisma.$transaction(async (tx) => {
    const goal = await lockOwnGoal(tx, userId, goalId)
    const savedBefore = await savedAmount(tx, goalId)
    const found = await tx.savingsContribution.deleteMany({ where: { id: contributionId, goalId } })
    if (found.count === 0) throw notFound('Contribution')
    const wasReached = savedBefore.gte(goal.targetAmount)
    const status = autoStatus(goal.status, await savedAmount(tx, goalId), goal.targetAmount, wasReached)
    if (status !== goal.status) await tx.savingsGoal.update({ where: { id: goalId }, data: { status } })
  })
  return getGoal(userId, goalId)
}
