import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as svc from '@/services/categories'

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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  })
}
