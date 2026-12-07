import { z } from 'zod'
import { transactionTypeSchema, type TransactionType } from './common.js'

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: 'Enter a category name' })
    .max(40, { message: 'Use at most 40 characters' }),
  type: transactionTypeSchema,
})
export type CreateCategoryInput = z.input<typeof createCategorySchema>

export interface Category {
  id: string
  name: string
  type: TransactionType
  /** true for categories that come with the app (shared by all users, read-only). */
  isDefault: boolean
}
