import type { z } from 'zod'
import type { Paginated, Transfer as TransferDto, createTransferSchema, listTransfersQuerySchema } from '@finnote/shared'
import { Prisma } from '../generated/prisma/client.js'
import { parseDate } from '../lib/dates.js'
import { Decimal, money } from '../lib/money.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, notFound } from '../utils/http-error.js'
import { getBalance } from './balance.service.js'
import { toTransferDto, transferInclude } from './serializers.js'
import { assertUserCap } from './transactions.service.js'

type CreateInput = z.output<typeof createTransferSchema>
type ListQuery = z.output<typeof listTransfersQuerySchema>

/**
 * Locks the given account rows until the end of the current database transaction.
 * Ids are sorted first: every request locks in the same order, so two transfers
 * between the same accounts can never wait for each other forever (deadlock).
 * Returns how many of the accounts really belong to the user.
 */
async function lockAccounts(tx: Prisma.TransactionClient, userId: string, ids: string[]): Promise<number> {
  const sorted = [...ids].sort()
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM accounts
    WHERE id IN (${Prisma.join(sorted)}) AND user_id = ${userId}::uuid
    ORDER BY id
    FOR UPDATE`
  return rows.length
}

export async function listTransfers(userId: string, q: ListQuery): Promise<Paginated<TransferDto>> {
  const where: Prisma.TransferWhereInput = {
    userId,
    ...(q.accountId ? { OR: [{ sourceAccountId: q.accountId }, { destinationAccountId: q.accountId }] } : {}),
  }
  const [total, rows] = await Promise.all([
    prisma.transfer.count({ where }),
    prisma.transfer.findMany({
      where,
      orderBy: [{ transferDate: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: transferInclude,
    }),
  ])
  return {
    data: rows.map(toTransferDto),
    page: q.page,
    pageSize: q.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
  }
}

export async function createTransfer(userId: string, input: CreateInput): Promise<TransferDto> {
  const { sourceAccountId, destinationAccountId } = input
  const amount = new Decimal(input.amount)

  const created = await prisma.$transaction(async (tx) => {
    // 1. Lock both accounts: nobody else can change their balances until we finish.
    const owned = await lockAccounts(tx, userId, [sourceAccountId, destinationAccountId])
    if (owned !== 2) throw notFound('Account') // missing, or belongs to someone else

    // 2. Same currency rule (v1 has UZS only, but the check keeps the rule explicit).
    const accounts = await tx.account.findMany({ where: { id: { in: [sourceAccountId, destinationAccountId] } } })
    if (new Set(accounts.map((a) => a.currency)).size > 1) {
      throw new HttpError(422, 'CURRENCY_MISMATCH', 'Both accounts must use the same currency')
    }

    // 3. Balance is computed INSIDE the transaction, after the lock, so it is up to date.
    const balance = await getBalance(userId, sourceAccountId, tx)
    if (amount.gt(balance)) {
      throw new HttpError(
        422,
        'INSUFFICIENT_FUNDS',
        `Not enough money in the source account. Available: ${money(balance)}`,
      )
    }

    await assertUserCap(tx, userId, 'transfers', () => tx.transfer.count({ where: { userId } }))
    return tx.transfer.create({
      data: {
        userId,
        sourceAccountId,
        destinationAccountId,
        amount: input.amount,
        description: input.description,
        transferDate: parseDate(input.transferDate),
      },
      include: transferInclude,
    })
  })
  return toTransferDto(created)
}

/** Deleting a transfer takes money back from the destination, so it must not go below zero. */
export async function deleteTransfer(userId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const transfer = await tx.transfer.findFirst({ where: { id, userId } })
    if (!transfer) throw notFound('Transfer')

    await lockAccounts(tx, userId, [transfer.sourceAccountId, transfer.destinationAccountId])
    const destinationBalance = await getBalance(userId, transfer.destinationAccountId, tx)
    if (destinationBalance.minus(transfer.amount).isNegative()) {
      throw new HttpError(
        422,
        'INSUFFICIENT_FUNDS',
        'This transfer cannot be deleted: the destination account has already spent that money',
      )
    }
    // deleteMany: if a parallel request already deleted it, we just delete nothing.
    await tx.transfer.deleteMany({ where: { id, userId } })
  })
}
