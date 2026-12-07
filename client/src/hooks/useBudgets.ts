import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UpdateBudgetInput } from '@finnote/shared'
import * as svc from '@/services/budgets'

export const useBudgets = (month: string) => useQuery({ queryKey: ['budgets', month], queryFn: () => svc.listBudgets(month) })

export function useCreateBudget() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.createBudget, onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets'] }) })
}
export function useUpdateBudget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateBudgetInput }) => svc.updateBudget(v.id, v.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets'] }),
  })
}
export function useDeleteBudget() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.deleteBudget, onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets'] }) })
}
