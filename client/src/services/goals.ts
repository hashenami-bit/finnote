import type {
  CreateContributionInput,
  CreateGoalInput,
  Goal,
  UpdateGoalInput,
} from '@finnote/shared'
import { api, asList } from './api'

export const listGoals = () => api.get<Goal[]>('/goals').then(asList)
export const getGoal = (id: string) => api.get<Goal>(`/goals/${id}`)
export const createGoal = (input: CreateGoalInput) => api.post<Goal>('/goals', input)
export const updateGoal = (id: string, input: UpdateGoalInput) => api.patch<Goal>(`/goals/${id}`, input)
export const deleteGoal = (id: string) => api.delete<void>(`/goals/${id}`)
export const addContribution = (id: string, input: CreateContributionInput) =>
  api.post<Goal>(`/goals/${id}/contributions`, input)
export const deleteContribution = (id: string, cid: string) =>
  api.delete<Goal>(`/goals/${id}/contributions/${cid}`)
