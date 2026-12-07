import { z } from 'zod'
import { idSchema, positiveMoneySchema } from './common.js'

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Use a month like 2026-12' })

export const createBudgetSchema = z.object({
  categoryId: idSchema,
  month: monthSchema,
  limitAmount: positiveMoneySchema,
})
export type CreateBudgetInput = z.input<typeof createBudgetSchema>

export const updateBudgetSchema = z.object({ limitAmount: positiveMoneySchema })
export type UpdateBudgetInput = z.input<typeof updateBudgetSchema>

export const listBudgetsQuerySchema = z.object({ month: monthSchema })

export interface Budget {
  id: string
  month: string
  limitAmount: string
  /** Expenses in this category during this month. */
  spentAmount: string
  remainingAmount: string
  usedPercent: number
  category: { id: string; name: string }
}
