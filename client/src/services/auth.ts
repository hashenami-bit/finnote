import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput, User } from '@finnote/shared'
import { api, ApiError } from './api'

/** Returns null when nobody is logged in (a 401 here is normal, not an error). */
export async function getMe(): Promise<User | null> {
  try {
    return (await api.get<{ user: User }>('/auth/me')).user
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null
    throw e
  }
}
export const login = (input: LoginInput) => api.post<{ user: User }>('/auth/login', input).then((r) => r.user)
export const register = (input: RegisterInput) => api.post<{ user: User }>('/auth/register', input).then((r) => r.user)
export const logout = () => api.post<void>('/auth/logout')
export const updateProfile = (input: UpdateProfileInput) =>
  api.patch<{ user: User }>('/auth/profile', input).then((r) => r.user)
export const changePassword = (input: ChangePasswordInput) => api.post<void>('/auth/change-password', input)
