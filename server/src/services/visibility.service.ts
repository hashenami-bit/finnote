import type { TransactionType } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, notFound } from '../utils/http-error.js'

/** Returns the account if it belongs to the user, otherwise 404 (never reveals other users' ids). */
export async function requireOwnAccount(userId: string, accountId: string) {
  const account = await prisma.account.findFirst({ where: { id: accountId, userId } })
  if (!account) throw notFound('Account')
  return account
}

/** A category is visible if it is built-in (userId null) or owned by this user. */
export async function requireVisibleCategory(userId: string, categoryId: string) {
  const category = await prisma.category.findFirst({
    where: { id: categoryId, OR: [{ userId: null }, { userId }] },
  })
  if (!category) throw notFound('Category')
  return category
}

/** Checks the category exists for this user AND matches the transaction type. */
export async function requireCategoryOfType(userId: string, categoryId: string, type: TransactionType) {
  const category = await requireVisibleCategory(userId, categoryId)
  if (category.type !== type) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Category does not match the transaction type', [
      { path: 'categoryId', message: `Choose a ${type.toLowerCase()} category` },
    ])
  }
  return category
}
