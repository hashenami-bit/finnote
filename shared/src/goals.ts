import { z } from 'zod'
import { dateSchema, optionalText, positiveMoneySchema } from './common.js'

export const goalStatuses = ['ACTIVE', 'COMPLETED', 'ARCHIVED'] as const
export const goalStatusSchema = z.enum(goalStatuses)
export type GoalStatus = z.infer<typeof goalStatusSchema>

const goalName = z
  .string()
  .trim()
  .min(1, { message: 'Enter a goal name' })
  .max(80, { message: 'Use at most 80 characters' })

export const createGoalSchema = z.object({
  name: goalName,
  targetAmount: positiveMoneySchema,
  targetDate: dateSchema.nullable().optional().transform((v) => v ?? null),
  description: optionalText(500),
})
export type CreateGoalInput = z.input<typeof createGoalSchema>

export const updateGoalSchema = z
  .object({
    name: goalName.optional(),
    targetAmount: positiveMoneySchema.optional(),
    targetDate: dateSchema.nullable().optional(),
    description: optionalText(500),
    status: goalStatusSchema.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update' })
export type UpdateGoalInput = z.input<typeof updateGoalSchema>

export const createContributionSchema = z.object({
  amount: positiveMoneySchema,
  contributionDate: dateSchema,
  description: optionalText(300),
})
export type CreateContributionInput = z.input<typeof createContributionSchema>

export interface Contribution {
  id: string
  amount: string
  contributionDate: string
  description: string | null
  createdAt: string
}

export interface Goal {
  id: string
  name: string
  targetAmount: string
  savedAmount: string
  /** 0-100, rounded down to one decimal place. */
  progressPercent: number
  targetDate: string | null
  description: string | null
  status: GoalStatus
  contributions?: Contribution[]
  createdAt: string
  updatedAt: string
}
