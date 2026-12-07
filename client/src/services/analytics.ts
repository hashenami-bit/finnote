import type { CategoryTotal, IncomeExpenseSeries, Overview, TrendPoint } from '@finnote/shared'
import { api, asList } from './api'

/** Same as the server's AccountActivity type (declared here so the client builds without it in shared). */
export interface AccountActivity {
  accountId: string
  name: string
  income: string
  expenses: string
  transfersIn: string
  transfersOut: string
  balance: string
}

export interface Range {
  from: string
  to: string
}
const q = (r: Range) => `from=${r.from}&to=${r.to}`

export const getOverview = (r: Range) => api.get<Overview>(`/analytics/overview?${q(r)}`)
export const getIncomeExpenses = (r: Range) => api.get<IncomeExpenseSeries>(`/analytics/income-expenses?${q(r)}`)
export const getCategoryTotals = (r: Range, type: 'EXPENSE' | 'INCOME' = 'EXPENSE') =>
  api.get<CategoryTotal[]>(`/analytics/categories?${q(r)}&type=${type}`).then(asList)
export const getTrends = (r: Range, months = 6) =>
  api.get<TrendPoint[]>(`/analytics/trends?${q(r)}&months=${months}`).then(asList)
export const getAccountActivity = (r: Range) =>
  api.get<AccountActivity[]>(`/analytics/accounts?${q(r)}`).then(asList)
