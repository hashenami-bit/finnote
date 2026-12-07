import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as svc from '@/services/categories'
import { invalidateMoney } from './invalidate'

export const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: svc.listCategories, staleTime: 5 * 60_000 })

export function useCreateCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: svc.createCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  })
}
export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: svc.deleteCategory,
    // The server cascades: budgets of the category are deleted, transactions/recurring rules lose the category.
    onSuccess: () => {
      invalidateMoney(qc) // includes transactions, budgets, recurring, analytics
      return qc.invalidateQueries({ queryKey: ['categories'] })
    },
  })
}
