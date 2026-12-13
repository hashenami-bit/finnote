import type { z } from 'zod'
import type { Budget as BudgetDto, createBudgetSchema } from '@finnote/shared'
import { Prisma } from '../generated/prisma/client.js'
import { addMonths, formatDate, formatMonth, parseMonth } from '../lib/dates.js'
import { Decimal, money, percent } from '../lib/money.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, conflict, notFound } from '../utils/http-error.js'
import { requireVisibleCategory } from './visibility.service.js'
import { assertUserCap } from './transactions.service.js'

type CreateInput = z.output<typeof createBudgetSchema>

const withCategory = { category: { select: { id: true, name: true } } } as const
type BudgetRow = Prisma.BudgetGetPayload<{ include: typeof withCategory }>

/** Expenses per category inside one month, from one grouped SQL query. */
async function spentByCategory(userId: string, monthStart: Date): Promise<Map<string, Decimal>> {
  const start = formatDate(monthStart)
  const end = formatDate(addMonths(monthStart, 1))
  const rows = await prisma.$queryRaw<{ category_id: string; total: string }[]>`
    SELECT category_id::text AS category_id, SUM(amount)::text AS total
    FROM transactions
    WHERE user_id = ${userId}::uuid
      AND type = 'EXPENSE'
      AND category_id IS NOT NULL
      AND transaction_date >= ${start}::date
      AND transaction_date < ${end}::date
    GROUP BY category_id`
  return new Map(rows.map((r) => [r.category_id, new Decimal(r.total)]))
}

function toBudgetDto(b: BudgetRow, spent: Decimal): BudgetDto {
  return {
    id: b.id,
    month: formatMonth(b.month),
    limitAmount: money(b.limitAmount),
    spentAmount: money(spent),
    remainingAmount: money(b.limitAmount.minus(spent)), // negative when over budget
    usedPercent: Math.min(999, percent(spent, b.limitAmount, false)),
    category: b.category,
  }
}

export async function listBudgets(userId: string, month: string) {
  const monthStart = parseMonth(month)
  const [budgets, spent] = await Promise.all([
    prisma.budget.findMany({ where: { userId, month: monthStart }, include: withCategory }),
    spentByCategory(userId, monthStart),
  ])
  return budgets
    .map((b) => toBudgetDto(b, spent.get(b.categoryId) ?? new Decimal(0)))
    .sort((a, b) => a.category.name.localeCompare(b.category.name))
}

async function getBudget(userId: string, id: string) {
  const budget = await prisma.budget.findFirst({ where: { id, userId }, include: withCategory })
  if (!budget) throw notFound('Budget')
  const spent = await spentByCategory(userId, budget.month)
  return toBudgetDto(budget, spent.get(budget.categoryId) ?? new Decimal(0))
}

export async function createBudget(userId: string, input: CreateInput) {
  const category = await requireVisibleCategory(userId, input.categoryId)
  if (category.type !== 'EXPENSE') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Budgets can only be set for expense categories', [
      { path: 'categoryId', message: 'Choose an expense category' },
    ])
  }
  const month = parseMonth(input.month)
  const existing = await prisma.budget.findFirst({ where: { userId, categoryId: category.id, month } })
  if (existing) throw conflict('You already have a budget for this category and month')
  const created = await prisma.$transaction(async (tx) => {
    await assertUserCap(tx, userId, 'budgets', () => tx.budget.count({ where: { userId } }))
    return tx.budget.create({
      data: { userId, categoryId: category.id, month, limitAmount: input.limitAmount },
    })
  })
  return getBudget(userId, created.id)
}

export async function updateBudget(userId: string, id: string, limitAmount: string) {
  const existing = await prisma.budget.findFirst({ where: { id, userId }, select: { id: true } })
  if (!existing) throw notFound('Budget')
  await prisma.budget.update({ where: { id }, data: { limitAmount } })
  return getBudget(userId, id)
}

export async function deleteBudget(userId: string, id: string) {
  const existing = await prisma.budget.findFirst({ where: { id, userId }, select: { id: true } })
  if (!existing) throw notFound('Budget')
  await prisma.budget.delete({ where: { id } })
}
