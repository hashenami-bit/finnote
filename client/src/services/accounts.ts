import type { Account, CreateAccountInput, UpdateAccountInput } from '@finnote/shared'
import { api, asList } from './api'

export const listAccounts = () => api.get<Account[]>('/accounts').then(asList)
export const createAccount = (input: CreateAccountInput) => api.post<Account>('/accounts', input)
export const updateAccount = (id: string, input: UpdateAccountInput) => api.patch<Account>(`/accounts/${id}`, input)
export const deleteAccount = (id: string) => api.delete<void>(`/accounts/${id}`)
