import { z } from 'zod'
import { dateSchema, idSchema, optionalText, paginationSchema, positiveMoneySchema } from './common.js'

export const createTransferSchema = z
  .object({
    sourceAccountId: idSchema,
    destinationAccountId: idSchema,
    amount: positiveMoneySchema,
    transferDate: dateSchema,
    description: optionalText(300),
  })
  .refine((v) => v.sourceAccountId !== v.destinationAccountId, {
    message: 'Choose two different accounts',
    path: ['destinationAccountId'],
  })
export type CreateTransferInput = z.input<typeof createTransferSchema>

export const listTransfersQuerySchema = paginationSchema.extend({
  accountId: idSchema.optional(),
})

export interface Transfer {
  id: string
  amount: string
  transferDate: string
  description: string | null
  sourceAccount: { id: string; name: string }
  destinationAccount: { id: string; name: string }
  createdAt: string
}
