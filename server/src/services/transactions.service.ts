import type { z } from 'zod'
import type {
  Paginated,
  Transaction as TransactionDto,
  createTransactionSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from '@finnote/shared'
import { Prisma } from '../generated/prisma/client.js'
import { parseDate } from '../lib/dates.js'
import { prisma } from '../lib/prisma.js'
import { notFound } from '../utils/http-error.js'
import { toTransactionDto, transactionInclude } from './serializers.js'
import { requireCategoryOfType, requireOwnAccount } from './visibility.service.js'

type CreateInput = z.output<typeof createTransactionSchema>
type UpdateInput = z.output<typeof updateTransactionSchema>
export type TransactionFilters = z.output<typeof listTransactionsQuerySchema>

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
  const created = await prisma.transaction.create({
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

