import { useQuery } from '@tanstack/react-query'
import * as svc from '@/services/analytics'

type R = svc.Range
export const useOverview = (r: R) => useQuery({ queryKey: ['analytics', 'overview', r], queryFn: () => svc.getOverview(r) })
export const useIncomeExpenses = (r: R) =>
  useQuery({ queryKey: ['analytics', 'income-expenses', r], queryFn: () => svc.getIncomeExpenses(r) })
export const useCategoryTotals = (r: R) =>
  useQuery({ queryKey: ['analytics', 'categories', r], queryFn: () => svc.getCategoryTotals(r) })
export const useTrends = (r: R) => useQuery({ queryKey: ['analytics', 'trends', r], queryFn: () => svc.getTrends(r, 6) })
export const useAccountActivity = (r: R) =>
  useQuery({ queryKey: ['analytics', 'accounts', r], queryFn: () => svc.getAccountActivity(r) })
