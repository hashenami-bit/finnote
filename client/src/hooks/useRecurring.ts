import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UpdateRecurringInput } from '@finnote/shared'
import * as svc from '@/services/recurring'
import { invalidateMoney } from './invalidate'

export const useRecurring = () => useQuery({ queryKey: ['recurring'], queryFn: svc.listRecurring })

export function useCreateRecurring() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.createRecurring, onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring'] }) })
}
export function useUpdateRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateRecurringInput }) => svc.updateRecurring(v.id, v.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring'] }),
  })
}
export function useDeleteRecurring() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.deleteRecurring, onSuccess: () => qc.invalidateQueries({ queryKey: ['recurring'] }) })
}
/** Posting due items creates real transactions, so refresh all money views. */
export function useRunRecurring() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.runRecurring, onSuccess: () => invalidateMoney(qc) })
}
