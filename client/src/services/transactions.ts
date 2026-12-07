import type {
  CreateTransactionInput,
  ImportResult,
  Paginated,
  Transaction,
  UpdateTransactionInput,
} from '@finnote/shared'
import { api, request, toQuery } from './api'

export interface TransactionFilters {
  page?: number
  pageSize?: number
  type?: string
  accountId?: string
  categoryId?: string
  from?: string
  to?: string
  search?: string
  sort?: string
  order?: string
}

export const listTransactions = (f: TransactionFilters) =>
  api.get<Paginated<Transaction>>(`/transactions${toQuery({ ...f })}`)
export const createTransaction = (input: CreateTransactionInput) => api.post<Transaction>('/transactions', input)
export const updateTransaction = (id: string, input: UpdateTransactionInput) =>
  api.patch<Transaction>(`/transactions/${id}`, input)
export const deleteTransaction = (id: string) => api.delete<void>(`/transactions/${id}`)

/** URL for the CSV download link (same filters, no paging). */
export function exportUrl(f: TransactionFilters): string {
  const { page: _p, pageSize: _s, ...rest } = f
  return `/api/v1/transactions/export${toQuery({ ...rest })}`
}

export const importTransactions = (csv: string) =>
  request<ImportResult>('/transactions/import', { method: 'POST', rawBody: csv, contentType: 'text/csv' })
