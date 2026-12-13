import type { z } from 'zod'
import type {
  Paginated,
  Transaction as TransactionDto,
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '@finnote/shared'
import { Prisma } from '../generated/prisma/client.js'
import { env } from '../config/env.js'
import { parseDate } from '../lib/dates.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, notFound } from '../utils/http-error.js'
import { toTransactionDto, transactionInclude } from './serializers.js'
import { requireCategoryOfType, requireOwnAccount } from './visibility.service.js'

type CreateInput = z.output<typeof createTransactionSchema>
type UpdateInput = z.output<typeof updateTransactionSchema>
export type TransactionFilters = z.output<typeof listTransactionsQuerySchema>

/**
 * Per-user limit (D-19): one account cannot fill the shared free database.
 * About 7 years of daily use; the same idea as the 50-accounts and 50-rules caps.
 */
export const MAX_TRANSACTIONS = 10_000

/**
 * Refuses new rows when all tables together are close to what the hosting plan can hold
 * (DB_ROW_LIMIT), so many accounts together cannot fill the database (D-19). It reads
 * Postgres's own live-row statistics (cheap, updated within about a second). Call it only when
 * something is about to be inserted: reads, logins and empty runs keep working.
 */
export async function assertStorageRoom(db: Prisma.TransactionClient): Promise<void> {
  if (env.DB_ROW_LIMIT <= 0) return
  const [row] = await db.$queryRaw<{ rows: bigint | null }[]>`
    SELECT SUM(n_live_tup)::bigint AS rows FROM pg_stat_user_tables WHERE schemaname = 'public'`
  if (row?.rows != null && Number(row.rows) >= env.DB_ROW_LIMIT) {
    throw new HttpError(503, 'STORAGE_FULL', 'The app is out of storage space. Please try again later')
  }
}

/** Per-user limits for the other tables (D-19), so one user cannot use up DB_ROW_LIMIT alone. */
export const USER_CAPS = { transfers: 10_000, categories: 200, goals: 100, budgets: 1_000 } as const

/**
 * Takes a per-user lock for one kind of record, then refuses with 422 if the user already has
 * `USER_CAPS[kind]` of them and 503 if the whole database is full. Call it inside the same
 * `prisma.$transaction` as the insert, so parallel requests cannot pass the limit together.
 */
export async function assertUserCap(
  tx: Prisma.TransactionClient,
  userId: string,
  kind: keyof typeof USER_CAPS,
  count: () => Promise<number>,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${kind + ':' + userId}))`
  if ((await count()) >= USER_CAPS[kind]) {
    throw new HttpError(422, 'LIMIT_REACHED', `You can have at most ${USER_CAPS[kind]} ${kind}`)
  }
  await assertStorageRoom(tx)
}

/**
 * Locks this user's transaction count for the rest of the database transaction and returns
 * how many more rows fit. Every code path that inserts transactions calls this first, inside
 * the same `prisma.$transaction`, so parallel requests cannot pass the cap together.
 */
export async function lockTransactionRoom(tx: Prisma.TransactionClient, userId: string): Promise<number> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'transactions:' + userId}))`
  const count = await tx.transaction.count({ where: { userId } })
  return MAX_TRANSACTIONS - count
}

/** The 422 answer when a user is at the per-user limit. `room` = how many more rows fit. */
export function transactionLimitReached(room = 0) {
  const left = room > 0 ? ` Only ${room} more can be added.` : ''
  return new HttpError(422, 'LIMIT_REACHED', `You can have at most ${MAX_TRANSACTIONS} transactions.${left}`)
}

/** Builds the WHERE clause. Always starts with the owner, so other users' rows are never matched. */
export function buildWhere(userId: string, q: TransactionFilters): Prisma.TransactionWhereInput {
  const search = q.search?.trim()
  return {
    userId,
    ...(q.type ? { type: q.type } : {}),
    ...(q.accountId ? { accountId: q.accountId } : {}),
    ...(q.categoryId ? { categoryId: q.categoryId } : {}),
    ...(q.from || q.to
      ? {
          transactionDate: {
            ...(q.from ? { gte: parseDate(q.from) } : {}),
            ...(q.to ? { lte: parseDate(q.to) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  }
}

/** Chosen sort first, then newest-first as a stable tie-breaker so pages never overlap. */
export function buildOrderBy(q: TransactionFilters): Prisma.TransactionOrderByWithRelationInput[] {
  return [{ [q.sort]: q.order }, { createdAt: 'desc' }, { id: 'asc' }]
}

export async function listTransactions(userId: string, q: TransactionFilters): Promise<Paginated<TransactionDto>> {
  const where = buildWhere(userId, q)
  const [total, rows] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: buildOrderBy(q),
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: transactionInclude,
    }),
  ])
  return {
    data: rows.map(toTransactionDto),
    page: q.page,
    pageSize: q.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  }
}

async function findOwned(userId: string, id: string) {
  const row = await prisma.transaction.findFirst({ where: { id, userId }, include: transactionInclude })
  if (!row) throw notFound('Transaction')
  return row
}

export async function getTransaction(userId: string, id: string) {
  return toTransactionDto(await findOwned(userId, id))
}

export async function createTransaction(userId: string, input: CreateInput) {
  await requireOwnAccount(userId, input.accountId)
  if (input.categoryId) await requireCategoryOfType(userId, input.categoryId, input.type)
  const created = await prisma.$transaction(async (tx) => {
    if ((await lockTransactionRoom(tx, userId)) < 1) throw transactionLimitReached()
    await assertStorageRoom(tx)
    return tx.transaction.create({
      data: {
        userId,
        accountId: input.accountId,
        categoryId: input.categoryId,
        title: input.title,
        amount: input.amount,
        type: input.type,
        description: input.description,
        transactionDate: parseDate(input.transactionDate),
      },
      include: transactionInclude,
    })
  })
  return toTransactionDto(created)
}

export async function updateTransaction(userId: string, id: string, input: UpdateInput) {
  const existing = await findOwned(userId, id)

  // Re-check the final combination (new values where sent, old values otherwise).
  const accountId = input.accountId ?? existing.account.id
  const type = input.type ?? existing.type
  const categoryId = input.categoryId === undefined ? (existing.category?.id ?? null) : input.categoryId
  if (input.accountId) await requireOwnAccount(userId, input.accountId)
  if (categoryId) await requireCategoryOfType(userId, categoryId, type)

  const updated = await prisma.transaction.update({
    where: { id },
    data: {
      accountId,
      categoryId,
      type,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.transactionDate !== undefined ? { transactionDate: parseDate(input.transactionDate) } : {}),
    },
    include: transactionInclude,
  })
  return toTransactionDto(updated)
}

export async function deleteTransaction(userId: string, id: string) {
  await findOwned(userId, id)
  await prisma.transaction.delete({ where: { id } })
}

