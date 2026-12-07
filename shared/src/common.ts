import { z } from 'zod'

/** Largest value that fits in PostgreSQL NUMERIC(14,2). */
export const MAX_AMOUNT = '999999999999.99'

/** Money travels as a string ("125000.50") so no floating-point rounding happens. */
const moneyPattern = /^\d{1,12}(\.\d{1,2})?$/

/** A non-negative money amount, e.g. an opening balance. */
export const moneySchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim().replace(/\s/g, ''))
  .refine((v) => moneyPattern.test(v), {
    message: 'Enter an amount with up to 2 decimal places',
  })

/** A money amount that must be greater than zero. */
export const positiveMoneySchema = moneySchema.refine((v) => Number(v) > 0, {
  message: 'Amount must be greater than zero',
})

/** Calendar date as YYYY-MM-DD. */
export const dateSchema = z.iso
  .date({ message: 'Use a valid date (YYYY-MM-DD)' })
  .refine((v) => v >= '1900-01-01' && v <= '2100-12-31', {
    message: 'Use a date between 1900 and 2100',
  })

export const idSchema = z.uuid({ message: 'Invalid id' })

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: `Use at most ${max} characters` })
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

export const dateRangeSchema = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: '"From" date must be on or before "To" date',
    path: ['to'],
  })

export const transactionTypes = ['INCOME', 'EXPENSE'] as const
export const transactionTypeSchema = z.enum(transactionTypes)
export type TransactionType = z.infer<typeof transactionTypeSchema>

export const CURRENCY = 'UZS' as const

/** Standard error body returned by every API endpoint. */
export interface ApiError {
  error: {
    code: string
    message: string
    details?: { path: string; message: string }[]
  }
}

export interface Paginated<T> {
  data: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}
