import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CreateContributionInput, UpdateGoalInput } from '@finnote/shared'
import * as svc from '@/services/goals'

export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: svc.listGoals })
export const useGoal = (id: string | null) =>
  useQuery({ queryKey: ['goal', id], queryFn: () => svc.getGoal(id!), enabled: !!id })

function useRefreshGoals() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ['goals'] })
    void qc.invalidateQueries({ queryKey: ['goal'] })
  }
}
export function useCreateGoal() {
  const refresh = useRefreshGoals()
  return useMutation({ mutationFn: svc.createGoal, onSuccess: refresh })
}
export function useUpdateGoal() {
  const refresh = useRefreshGoals()
  return useMutation({
    mutationFn: (v: { id: string; input: UpdateGoalInput }) => svc.updateGoal(v.id, v.input),
    onSuccess: refresh,
  })
}
export function useDeleteGoal() {
  const refresh = useRefreshGoals()
  return useMutation({ mutationFn: svc.deleteGoal, onSuccess: refresh })
}
export function useAddContribution() {
  const refresh = useRefreshGoals()
  return useMutation({
    mutationFn: (v: { id: string; input: CreateContributionInput }) => svc.addContribution(v.id, v.input),
    onSuccess: refresh,
  })
}
export function useDeleteContribution() {
  const refresh = useRefreshGoals()
  return useMutation({
    mutationFn: (v: { id: string; cid: string }) => svc.deleteContribution(v.id, v.cid),
    onSuccess: refresh,
  })
}
