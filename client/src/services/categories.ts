import type { Category, CreateCategoryInput } from '@finnote/shared'
import { api, asList } from './api'

export const listCategories = () => api.get<Category[]>('/categories').then(asList)
export const createCategory = (input: CreateCategoryInput) => api.post<Category>('/categories', input)
export const deleteCategory = (id: string) => api.delete<void>(`/categories/${id}`)
