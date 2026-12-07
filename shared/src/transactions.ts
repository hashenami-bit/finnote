import { z } from 'zod'
import {
  dateRangeSchema,
  dateSchema,
  idSchema,
  optionalText,
  paginationSchema,
  positiveMoneySchema,
  transactionTypeSchema,
  type TransactionType,
} from './common.js'

const title = z
  .string()
  .trim()
  .min(1, { message: 'Enter a title' })
  .max(120, { message: 'Use at most 120 characters' })

export const createTransactionSchema = z.object({
  accountId: idSchema,
  categoryId: idSchema.nullable().optional().transform((v) => v ?? null),
  title,
  amount: positiveMoneySchema,
  type: transactionTypeSchema,
  transactionDate: dateSchema,
  description: optionalText(500),
})
export type CreateTransactionInput = z.input<typeof createTransactionSchema>

export const updateTransactionSchema = z
  .object({
    accountId: idSchema.optional(),
    categoryId: idSchema.nullable().optional(),
    title: title.optional(),
    amount: positiveMoneySchema.optional(),
    type: transactionTypeSchema.optional(),
    transactionDate: dateSchema.optional(),
    description: optionalText(500),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' })
export type UpdateTransactionInput = z.input<typeof updateTransactionSchema>

export const transactionSortFields = ['transactionDate', 'amount', 'title', 'createdAt'] as const

export const listTransactionsQuerySchema = paginationSchema
  .extend({
    type: transactionTypeSchema.optional(),
    accountId: idSchema.optional(),
    categoryId: idSchema.optional(),
    search: z.string().trim().max(100).optional(),
    sort: z.enum(transactionSortFields).default('transactionDate'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .and(dateRangeSchema)
export type ListTransactionsQuery = z.input<typeof listTransactionsQuerySchema>

export interface Transaction {
  id: string
  title: string
  amount: string
  type: TransactionType
  transactionDate: string
  description: string | null
  account: { id: string; name: string }
  category: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
}

export interface ImportResult {
  imported: number
  rejected: { row: number; reason: string }[]
  duplicates: number
}
