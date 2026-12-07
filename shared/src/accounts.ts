import { z } from 'zod'
import { moneySchema } from './common.js'

export const accountTypes = ['CASH', 'BANK', 'CARD', 'SAVINGS', 'OTHER'] as const
export const accountTypeSchema = z.enum(accountTypes)
export type AccountType = z.infer<typeof accountTypeSchema>

export const accountTypeLabels: Record<AccountType, string> = {
  CASH: 'Cash',
  BANK: 'Bank account',
  CARD: 'Card',
  SAVINGS: 'Savings account',
  OTHER: 'Other',
}

const accountName = z
  .string()
  .trim()
  .min(1, { message: 'Enter an account name' })
  .max(60, { message: 'Use at most 60 characters' })

export const createAccountSchema = z.object({
  name: accountName,
  type: accountTypeSchema,
  openingBalance: moneySchema.default('0'),
})
export type CreateAccountInput = z.input<typeof createAccountSchema>

export const updateAccountSchema = z
  .object({
    name: accountName.optional(),
    type: accountTypeSchema.optional(),
    openingBalance: moneySchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
export type UpdateAccountInput = z.input<typeof updateAccountSchema>

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: 'UZS'
  openingBalance: string
  /** Current balance = opening + income - expenses + transfers in - transfers out. */
  balance: string
  transactionCount: number
  createdAt: string
  updatedAt: string
}
