import type { z } from 'zod'
import type { createAccountSchema, updateAccountSchema } from '@finnote/shared'
import { prisma } from '../lib/prisma.js'
import { HttpError, conflict, notFound } from '../utils/http-error.js'
import { getBalances } from './balance.service.js'
import { toAccountDto } from './serializers.js'
import { assertStorageRoom } from './transactions.service.js'

type CreateInput = z.output<typeof createAccountSchema>
type UpdateInput = z.output<typeof updateAccountSchema>

async function assertNameFree(userId: string, name: string, exceptId?: string) {
  const taken = await prisma.account.findFirst({
    where: {
      userId,
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId ? { NOT: { id: exceptId } } : {}),
    },
    select: { id: true },
  })
  if (taken) throw conflict('You already have an account with this name')
}

export async function listAccounts(userId: string) {
  const [accounts, balances] = await Promise.all([
    prisma.account.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    getBalances(userId),
  ])
  return accounts.map((a) => {
    const b = balances.get(a.id)
    return toAccountDto(a, b!.balance, b!.transactionCount)
  })
}

export async function getAccount(userId: string, id: string) {
  const account = await prisma.account.findFirst({ where: { id, userId } })
  if (!account) throw notFound('Account')
  const b = (await getBalances(userId, [id])).get(id)!
  return toAccountDto(account, b.balance, b.transactionCount)
}

/** Per-user limit so one account cannot fill the free database. */
export const MAX_ACCOUNTS = 50

export async function createAccount(userId: string, input: CreateInput) {
  await assertNameFree(userId, input.name)
  const account = await prisma.$transaction(async (tx) => {
    // Per-user lock: two requests at the same moment cannot both pass the limit check
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'accounts:' + userId}))`
    if ((await tx.account.count({ where: { userId } })) >= MAX_ACCOUNTS) {
      throw new HttpError(422, 'LIMIT_REACHED', `You can have at most ${MAX_ACCOUNTS} accounts`)
    }
    await assertStorageRoom(tx)
    return tx.account.create({
      data: { userId, name: input.name, type: input.type, openingBalance: input.openingBalance },
    })
  })
  return getAccount(userId, account.id)
}

export async function updateAccount(userId: string, id: string, input: UpdateInput) {
  const existing = await prisma.account.findFirst({ where: { id, userId } })
  if (!existing) throw notFound('Account')
  if (input.name) await assertNameFree(userId, input.name, id)
  await prisma.account.update({ where: { id }, data: input })
  return getAccount(userId, id)
}

export async function deleteAccount(userId: string, id: string) {
  const existing = await prisma.account.findFirst({ where: { id, userId } })
  if (!existing) throw notFound('Account')
  const [transactions, transfers, rules] = await Promise.all([
    prisma.transaction.count({ where: { accountId: id } }),
    prisma.transfer.count({
      where: { OR: [{ sourceAccountId: id }, { destinationAccountId: id }] },
    }),
    prisma.recurringTransaction.count({ where: { accountId: id } }),
  ])
  if (transactions > 0 || transfers > 0 || rules > 0) {
    throw conflict(
      `This account has ${transactions} transaction(s), ${transfers} transfer(s) and ${rules} recurring rule(s). Delete or move them first.`,
    )
  }
  await prisma.account.delete({ where: { id } })
}
