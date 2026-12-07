import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as svc from '@/services/transfers'
import { invalidateMoney } from './invalidate'

export function useTransfers(f: { page?: number; pageSize?: number; accountId?: string }) {
  return useQuery({ queryKey: ['transfers', f], queryFn: () => svc.listTransfers(f), placeholderData: keepPreviousData })
}
export function useCreateTransfer() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.createTransfer, onSuccess: () => invalidateMoney(qc) })
}
export function useDeleteTransfer() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.deleteTransfer, onSuccess: () => invalidateMoney(qc) })
}
