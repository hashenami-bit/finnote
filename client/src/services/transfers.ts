import type { CreateTransferInput, Paginated, Transfer } from '@finnote/shared'
import { api, toQuery } from './api'

export const listTransfers = (f: { page?: number; pageSize?: number; accountId?: string }) =>
  api.get<Paginated<Transfer>>(`/transfers${toQuery(f)}`)
export const createTransfer = (input: CreateTransferInput) => api.post<Transfer>('/transfers', input)
export const deleteTransfer = (id: string) => api.delete<void>(`/transfers/${id}`)
