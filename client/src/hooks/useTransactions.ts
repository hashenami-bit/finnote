import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UpdateTransactionInput } from '@finnote/shared'
import * as svc from '@/services/transactions'
import { invalidateMoney } from './invalidate'

export function useTransactions(filters: svc.TransactionFilters) {
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => svc.listTransactions(filters),
    placeholderData: keepPreviousData, // keep the old page visible while the next one loads
  })
}
export function useCreateTransaction() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.createTransaction, onSuccess: () => invalidateMoney(qc) })
}
export function useUpdateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateTransactionInput }) => svc.updateTransaction(v.id, v.input),
    onSuccess: () => invalidateMoney(qc),
  })
}
export function useDeleteTransaction() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.deleteTransaction, onSuccess: () => invalidateMoney(qc) })
}
export function useImportTransactions() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.importTransactions, onSuccess: () => invalidateMoney(qc) })
}
