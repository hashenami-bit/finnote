import { z } from 'zod'

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'Enter a valid email address' }).max(254))

const password = z
  .string()
  .min(8, { message: 'Password must be at least 8 characters' })
  .max(128, { message: 'Password must be at most 128 characters' })
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
    message: 'Password must contain at least one letter and one number',
  })

const name = z
  .string()
  .trim()
  .min(2, { message: 'Name must be at least 2 characters' })
  .max(80, { message: 'Name must be at most 80 characters' })

export const themes = ['light', 'dark', 'system'] as const
export const themeSchema = z.enum(themes)
export type Theme = z.infer<typeof themeSchema>

export const registerSchema = z.object({ name, email, password })
export type RegisterInput = z.input<typeof registerSchema>

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { message: 'Enter your password' }).max(128),
})
export type LoginInput = z.input<typeof loginSchema>

export const updateProfileSchema = z
  .object({ name: name.optional(), email: email.optional(), theme: themeSchema.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' })
export type UpdateProfileInput = z.input<typeof updateProfileSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, { message: 'Enter your current password' }).max(128),
    newPassword: password,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  })
export type ChangePasswordInput = z.input<typeof changePasswordSchema>

export interface User {
  id: string
  name: string
  email: string
  theme: Theme
  createdAt: string
}
