import type { Budget, CreateBudgetInput, UpdateBudgetInput } from '@finnote/shared'
import { api, asList } from './api'

export const listBudgets = (month: string) => api.get<Budget[]>(`/budgets?month=${month}`).then(asList)
export const createBudget = (input: CreateBudgetInput) => api.post<Budget>('/budgets', input)
export const updateBudget = (id: string, input: UpdateBudgetInput) => api.patch<Budget>(`/budgets/${id}`, input)
export const deleteBudget = (id: string) => api.delete<void>(`/budgets/${id}`)
