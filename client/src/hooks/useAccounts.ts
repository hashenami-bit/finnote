import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UpdateAccountInput } from '@finnote/shared'
import * as svc from '@/services/accounts'
import { invalidateMoney } from './invalidate'

export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: svc.listAccounts })

export function useCreateAccount() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.createAccount, onSuccess: () => invalidateMoney(qc) })
}
export function useUpdateAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateAccountInput }) => svc.updateAccount(v.id, v.input),
    onSuccess: () => invalidateMoney(qc),
  })
}
export function useDeleteAccount() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: svc.deleteAccount, onSuccess: () => invalidateMoney(qc) })
}
