import type { z } from 'zod'
import type {
  RecurringTransaction as RecurringDto,
  RunRecurringResult,
  createRecurringSchema,
  updateRecurringSchema,
} from '@finnote/shared'
import type { Frequency } from '../generated/prisma/client.js'
import { addDays, addMonths, formatDate, parseDate, todayIso } from '../lib/dates.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, notFound } from '../utils/http-error.js'
import { recurringInclude, toRecurringDto } from './serializers.js'
import { assertStorageRoom, lockTransactionRoom, transactionLimitReached } from './transactions.service.js'
import { requireCategoryOfType, requireOwnAccount } from './visibility.service.js'

type CreateInput = z.output<typeof createRecurringSchema>
type UpdateInput = z.output<typeof updateRecurringSchema>

/** Safety limit: one "run" never creates more than this many transactions per rule. */
export const MAX_PER_RULE = 100

export async function listRecurring(userId: string): Promise<RecurringDto[]> {
  const rows = await prisma.recurringTransaction.findMany({
    where: { userId },
    orderBy: [{ nextExecutionDate: 'asc' }, { createdAt: 'asc' }],
    include: recurringInclude,
  })
  return rows.map(toRecurringDto)
}

/** Per-user limit: each rule can post up to 100 rows per run, so the number of rules is capped. */
export const MAX_RECURRING_RULES = 50

export async function createRecurring(userId: string, input: CreateInput): Promise<RecurringDto> {
  await requireOwnAccount(userId, input.accountId)
  if (input.categoryId) await requireCategoryOfType(userId, input.categoryId, input.type)
  const created = await prisma.$transaction(async (tx) => {
    // Per-user lock: two requests at the same moment cannot both pass the limit check
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'recurring:' + userId}))`
    if ((await tx.recurringTransaction.count({ where: { userId } })) >= MAX_RECURRING_RULES) {
      throw new HttpError(
        422,
        'LIMIT_REACHED',
        `You can have at most ${MAX_RECURRING_RULES} recurring rules`,
      )
    }
    return tx.recurringTransaction.create({
      data: {
        userId,
        accountId: input.accountId,
        categoryId: input.categoryId,
        title: input.title,
        amount: input.amount,
        type: input.type,
        frequency: input.frequency,
        startDate: parseDate(input.startDate),
        endDate: input.endDate ? parseDate(input.endDate) : null,
        nextExecutionDate: parseDate(input.startDate), // the first transaction is due on the start date
      },
      include: recurringInclude,
    })
  })
  return toRecurringDto(created)
}

export async function updateRecurring(
  userId: string,
  id: string,
  input: UpdateInput,
): Promise<RecurringDto> {
  const existing = await prisma.recurringTransaction.findFirst({ where: { id, userId } })
  if (!existing) throw notFound('Recurring transaction')

  if (input.categoryId) await requireCategoryOfType(userId, input.categoryId, existing.type)
  if (input.endDate && input.endDate < formatDate(existing.startDate)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'End date must be on or after the start date', [
      { path: 'endDate', message: 'End date must be on or after the start date' },
    ])
  }
  const updated = await prisma.recurringTransaction.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.endDate !== undefined
        ? { endDate: input.endDate ? parseDate(input.endDate) : null }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      // Resuming a paused rule skips the dates missed while it was paused
      ...(input.isActive === true && !existing.isActive
        ? {
            nextExecutionDate: firstOnOrAfter(
              existing.startDate,
              existing.frequency,
              existing.nextExecutionDate,
              parseDate(todayIso()),
            ),
          }
        : {}),
    },
    include: recurringInclude,
  })
  return toRecurringDto(updated)
}

export async function deleteRecurring(userId: string, id: string) {
  const existing = await prisma.recurringTransaction.findFirst({
    where: { id, userId },
    select: { id: true },
  })
  if (!existing) throw notFound('Recurring transaction')
  // Transactions already created by this rule stay (their recurring_id becomes empty).
  await prisma.recurringTransaction.delete({ where: { id } })
}

/** The n-th due date of a rule (n = 0 is the start date). Counting from the start avoids day drift (31st -> 28th -> 28th). */
function occurrence(start: Date, frequency: Frequency, n: number): Date {
  if (frequency === 'WEEKLY') return addDays(start, 7 * n)
  return addMonths(start, (frequency === 'MONTHLY' ? 1 : 12) * n)
}

/** First due date that is on or after both `notBefore` dates (used when a paused rule is resumed). */
function firstOnOrAfter(start: Date, frequency: Frequency, current: Date, today: Date): Date {
  const limit = current > today ? current : today
  let n = 0
  let date = occurrence(start, frequency, n)
  while (date < limit && n < 100_000) date = occurrence(start, frequency, ++n)
  return date
}

/**
 * Creates the transactions that are due for every active rule of this user.
 *
 * This is USER-TRIGGERED (a button calls POST /recurring-transactions/run). There is no
 * background scheduler, so nothing is posted unless the user asks for it.
 *
 * Running it twice is safe (idempotent): transactions have a unique key (recurring_id, date)
 * and we insert with skipDuplicates (INSERT ... ON CONFLICT DO NOTHING).
 */
export async function runRecurring(userId: string): Promise<RunRecurringResult> {
  const today = parseDate(todayIso())

  return prisma.$transaction(async (tx) => {
    // Per-user transaction limit (D-19): post only what fits, leave the rest due.
    // The lock comes BEFORE reading the rules, so a second run at the same moment waits and
    // then sees the dates the first run already moved forward (never an old copy).
    let room = await lockTransactionRoom(tx, userId)
    const rules = await tx.recurringTransaction.findMany({
      where: { userId, isActive: true, nextExecutionDate: { lte: today } },
      orderBy: [{ nextExecutionDate: 'asc' }, { createdAt: 'asc' }], // oldest due first when room is short
    })
    let created = 0
    let storageChecked = false

    for (const rule of rules) {
      // With room left, collect at most that many dates. With no room, still walk the dates
      // so an ended rule (nothing due) moves on and the run answers {created: 0} as before.
      const cap = room > 0 ? Math.min(MAX_PER_RULE, room) : MAX_PER_RULE
      const dueDates: Date[] = []
      let n = 0
      let date = occurrence(rule.startDate, rule.frequency, n)
      // Skip occurrences that were already handled, collect the due ones.
      while (
        date <= today &&
        (!rule.endDate || date <= rule.endDate) &&
        dueDates.length < cap
      ) {
        if (date >= rule.nextExecutionDate) dueDates.push(date)
        n++
        date = occurrence(rule.startDate, rule.frequency, n)
      }

      if (dueDates.length > 0 && room <= 0) {
        // Nothing posted at all: tell the user why. Otherwise keep what was posted;
        // this rule and the ones after it stay due.
        if (created === 0) throw transactionLimitReached()
        break
      }

      if (dueDates.length > 0) {
        if (!storageChecked) {
          await assertStorageRoom(tx) // only when something will be inserted
          storageChecked = true
        }
        const result = await tx.transaction.createMany({
          skipDuplicates: true,
          data: dueDates.map((d) => ({
            userId,
            accountId: rule.accountId,
            categoryId: rule.categoryId,
            title: rule.title,
            amount: rule.amount,
            type: rule.type,
            transactionDate: d,
            recurringId: rule.id,
            description: 'Created from a recurring rule',
          })),
        })
        created += result.count
        room -= result.count
      }
      // `date` is now the first occurrence that was NOT created: that is the next one due.
      await tx.recurringTransaction.update({
        where: { id: rule.id },
        data: { nextExecutionDate: date },
      })
    }
    return { created }
  })
}
