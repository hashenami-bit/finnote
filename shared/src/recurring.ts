import { z } from 'zod'
import {
  dateSchema,
  idSchema,
  positiveMoneySchema,
  transactionTypeSchema,
  type TransactionType,
} from './common.js'

export const frequencies = ['WEEKLY', 'MONTHLY', 'YEARLY'] as const
export const frequencySchema = z.enum(frequencies)
export type Frequency = z.infer<typeof frequencySchema>

const base = {
  accountId: idSchema,
  categoryId: idSchema.nullable().optional().transform((v) => v ?? null),
  title: z.string().trim().min(1, { message: 'Enter a title' }).max(120),
  amount: positiveMoneySchema,
  type: transactionTypeSchema,
  frequency: frequencySchema,
  startDate: dateSchema,
  endDate: dateSchema.nullable().optional().transform((v) => v ?? null),
}

export const createRecurringSchema = z
  .object(base)
  .refine((v) => !v.endDate || v.endDate >= v.startDate, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })
export type CreateRecurringInput = z.input<typeof createRecurringSchema>

export const updateRecurringSchema = z
  .object({
    title: base.title.optional(),
    amount: positiveMoneySchema.optional(),
    categoryId: idSchema.nullable().optional(),
    endDate: dateSchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' })
export type UpdateRecurringInput = z.input<typeof updateRecurringSchema>

export interface RecurringTransaction {
  id: string
  title: string
  amount: string
  type: TransactionType
  frequency: Frequency
  startDate: string
  endDate: string | null
  nextExecutionDate: string
  isActive: boolean
  account: { id: string; name: string }
  category: { id: string; name: string } | null
}

export interface RunRecurringResult {
  created: number
}
