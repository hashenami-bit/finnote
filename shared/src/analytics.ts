import { z } from 'zod'
import { dateSchema } from './common.js'

export const MAX_ANALYTICS_DAYS = 3660

export const analyticsQuerySchema = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((v) => v.from <= v.to, { message: '"From" must be on or before "To"', path: ['to'] })
  // Keeps reports small: at most about 10 years per request
  .refine((v) => Date.parse(v.to) - Date.parse(v.from) <= MAX_ANALYTICS_DAYS * 86_400_000, {
    message: 'Choose a range of 10 years or less',
    path: ['from'],
  })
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

/** Query for GET /analytics/categories: the date range plus which side to total (default EXPENSE). */
export const categoryAnalyticsTypeSchema = z.enum(['INCOME', 'EXPENSE']).default('EXPENSE')

/** Query for GET /analytics/trends: how many calendar months to return (1-24, default 6). */
export const trendsQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(6),
})

/** Per-account activity inside [from, to]. balance is the all-time current balance. */
export interface AccountActivity {
  accountId: string
  name: string
  income: string
  expenses: string
  transfersIn: string
  transfersOut: string
  balance: string
}
