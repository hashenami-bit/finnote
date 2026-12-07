import type { Theme } from '@finnote/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as auth from '@/services/auth'

export const ME_KEY = ['me']

/** The logged-in user, or null when logged out. */
export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: auth.getMe, staleTime: 5 * 60_000, retry: false })
}

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: auth.login,
    onSuccess: (user) => {
      qc.clear() // drop anything cached for a previous user on this browser
      qc.setQueryData(ME_KEY, user)
    },
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: auth.register,
    onSuccess: (user) => {
      qc.clear() // drop anything cached for a previous user on this browser
      qc.setQueryData(ME_KEY, user)
    },
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: auth.logout,
    onSettled: () => {
      qc.clear() // forget every cached private record
      qc.setQueryData(ME_KEY, null)
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: auth.updateProfile,
    onSuccess: (user) => qc.setQueryData(ME_KEY, user),
  })
}

export function useChangePassword() {
  return useMutation({ mutationFn: auth.changePassword })
}

export type { Theme }
