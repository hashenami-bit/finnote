import type { TransactionType } from '@finnote/shared'
import { prisma } from '../lib/prisma.js'
import { HttpError, conflict, notFound } from '../utils/http-error.js'
import { toCategoryDto } from './serializers.js'
import { assertUserCap } from './transactions.service.js'

/** Built-in categories (userId null) plus the user's own, optionally for one type. */
export async function listCategories(userId: string, type?: TransactionType) {
  const rows = await prisma.category.findMany({
    where: { OR: [{ userId: null }, { userId }], ...(type ? { type } : {}) },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  })
  return rows.map(toCategoryDto)
}

export async function createCategory(userId: string, input: { name: string; type: TransactionType }) {
  // The database unique key ignores NULL user ids, so check built-in duplicates here.
  const duplicate = await prisma.category.findFirst({
    where: {
      type: input.type,
      name: { equals: input.name, mode: 'insensitive' },
      OR: [{ userId: null }, { userId }],
    },
  })
  if (duplicate) throw conflict('A category with this name already exists')
  const created = await prisma.$transaction(async (tx) => {
    await assertUserCap(tx, userId, 'categories', () => tx.category.count({ where: { userId } }))
    return tx.category.create({ data: { userId, name: input.name, type: input.type } })
  })
  return toCategoryDto(created)
}

export async function deleteCategory(userId: string, id: string) {
  const category = await prisma.category.findFirst({ where: { id, OR: [{ userId: null }, { userId }] } })
  if (!category) throw notFound('Category')
  if (category.userId === null) {
    throw new HttpError(403, 'FORBIDDEN', 'Built-in categories cannot be deleted')
  }
  // Transactions keep existing: their category becomes empty (ON DELETE SET NULL).
  await prisma.category.delete({ where: { id } })
}

