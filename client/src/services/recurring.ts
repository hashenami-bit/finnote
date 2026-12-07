import type {
  CreateRecurringInput,
  RecurringTransaction,
  RunRecurringResult,
  UpdateRecurringInput,
} from '@finnote/shared'
import { api, asList } from './api'

export const listRecurring = () => api.get<RecurringTransaction[]>('/recurring-transactions').then(asList)
export const createRecurring = (input: CreateRecurringInput) =>
  api.post<RecurringTransaction>('/recurring-transactions', input)
export const updateRecurring = (id: string, input: UpdateRecurringInput) =>
  api.patch<RecurringTransaction>(`/recurring-transactions/${id}`, input)
export const deleteRecurring = (id: string) => api.delete<void>(`/recurring-transactions/${id}`)
export const runRecurring = () => api.post<RunRecurringResult>('/recurring-transactions/run')
