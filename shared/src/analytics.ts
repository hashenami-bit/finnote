import { z } from 'zod'
import { dateSchema } from './common.js'

export const analyticsQuerySchema = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((v) => v.from <= v.to, { message: '"From" must be on or before "To"', path: ['to'] })
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>

/**
 * Metric definitions (transfers are never counted as income or expense):
 * - totalBalance: sum of current balances of all accounts (all time, UZS)
 * - income / expenses: sum of INCOME / EXPENSE transactions dated inside [from, to]
 * - netCashFlow: income - expenses inside [from, to]
 * - savingsRate: netCashFlow / income * 100 (null when income is 0)
 */
export interface Overview {
  from: string
  to: string
  totalBalance: string
  income: string
  expenses: string
  netCashFlow: string
  savingsRate: number | null
  accountCount: number
  transactionCount: number
}

export interface IncomeExpensePoint {
  /** Bucket start date (YYYY-MM-DD); day buckets for ranges up to 62 days, month buckets otherwise. */
  period: string
  income: string
  expenses: string
}

export interface IncomeExpenseSeries {
  granularity: 'day' | 'month'
  points: IncomeExpensePoint[]
}

export interface CategoryTotal {
  categoryId: string | null
  name: string
  total: string
  percent: number
}

export interface TrendPoint {
  month: string
  expenses: string
  income: string
}
