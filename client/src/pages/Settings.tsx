import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { useNavigate } from 'react-router'
import { LogOut, Monitor, Moon, Sun, Trash2 } from 'lucide-react'
import {
  changePasswordSchema,
  createCategorySchema,
  updateProfileSchema,
  type Category,
  type ChangePasswordInput,
  type CreateCategoryInput,
  type Theme,
  type User,
} from '@finnote/shared'
import { Badge, Button, CardSection, ConfirmDialog, EmptyState, ErrorState, FormError, Input, Select, SkeletonRows } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useTheme } from '@/context/ThemeContext'
import { useChangePassword, useLogout, useMe, useUpdateProfile } from '@/hooks/useAuth'
import { useCategories, useCreateCategory, useDeleteCategory } from '@/hooks/useCategories'
import { applyApiError } from '@/lib/forms'
import { errorMessage } from '@/services/api'

/* ---------- profile ---------- */
interface ProfileValues {
  name: string
  email: string
  currentPassword: string
}

function ProfileForm({ user }: { user: User }) {
  const toast = useToast()
  const update = useUpdateProfile()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, reset, control, formState: { errors } } = useForm<ProfileValues>({
    defaultValues: { name: user.name, email: user.email, currentPassword: '' },
  })
  const emailChanged = (useWatch({ control, name: 'email' }) ?? '').trim().toLowerCase() !== user.email

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    // Send only what changed. Changing the email also needs the current password.
    const payload: { name?: string; email?: string; currentPassword?: string } = {}
    if (values.name.trim() !== user.name) payload.name = values.name
    if (emailChanged) {
      payload.email = values.email
      payload.currentPassword = values.currentPassword
    }
    if (Object.keys(payload).length === 0) {
      toast.success('Nothing to change')
      return
    }
    // Reuse the shared rules so the messages match the server
    const parsed = updateProfileSchema.safeParse(payload)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? '')
        if (field === 'name' || field === 'email' || field === 'currentPassword') setError(field, { message: issue.message })
        else setFormError(issue.message)
      }
      return
    }
    update.mutate(parsed.data, {
      onSuccess: (u) => {
        toast.success(payload.email ? 'Profile updated. Other devices were signed out.' : 'Profile updated')
        reset({ name: u.name, email: u.email, currentPassword: '' })
      },
      onError: (e) => setFormError(applyApiError(e, setError, ['name', 'email', 'currentPassword'])),
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
      <FormError message={formError} />
      <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
      <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      {emailChanged && (
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          hint="Needed to change your email address. Your other devices will be signed out."
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
      )}
      <Button type="submit" loading={update.isPending}>Save profile</Button>
    </form>
  )
}

/* ---------- appearance ---------- */
const themeOptions: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Same as device', icon: Monitor },
]

function Appearance() {
  const { theme, setTheme } = useTheme()
  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="grid max-w-md gap-2 sm:grid-cols-3">
        {themeOptions.map(({ value, label, icon: Icon }) => (
          <label key={value} className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-field px-3 py-2.5 text-sm font-medium has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text">
            <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => setTheme(value)} className="sr-only" />
            <Icon aria-hidden className="size-4" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* ---------- password ---------- */
function PasswordForm() {
  const toast = useToast()
  const change = useChangePassword()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  })
  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    change.mutate(values, {
      onSuccess: () => {
        toast.success('Password changed')
        reset()
      },
      onError: (e) => setFormError(applyApiError(e, setError, ['currentPassword', 'newPassword'])),
    })
  })
  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
      <FormError message={formError} />
      <Input label="Current password" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
      <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." error={errors.newPassword?.message} {...register('newPassword')} />
      <Button type="submit" loading={change.isPending}>Change password</Button>
    </form>
  )
}

/* ---------- categories ---------- */
type CatOut = z.output<typeof createCategorySchema>

function Categories() {
  const toast = useToast()
  const categories = useCategories()
  const create = useCreateCategory()
  const remove = useDeleteCategory()
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<CreateCategoryInput, unknown, CatOut>({
    resolver: zodResolver(createCategorySchema),
    defaultValues: { name: '', type: 'EXPENSE' },
  })
  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    create.mutate(values, {
      onSuccess: () => {
        toast.success('Category added')
        reset({ name: '', type: values.type })
      },
      onError: (e) => setFormError(applyApiError(e, setError, ['name', 'type'])),
    })
  })

  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Category deleted'),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null),
    })
  }

  if (categories.isPending) return <SkeletonRows rows={3} />
  if (categories.isError) return <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />
  const groups = [
    { type: 'EXPENSE', title: 'Expense categories' },
    { type: 'INCOME', title: 'Income categories' },
  ] as const

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-start">
        <div className="sm:col-span-3"><FormError message={formError} /></div>
        <Input label="New category name" error={errors.name?.message} {...register('name')} />
        <Select label="Type" error={errors.type?.message} {...register('type')}>
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </Select>
        <Button type="submit" loading={create.isPending} className="sm:mt-6">Add</Button>
      </form>
      {categories.data.length === 0 ? (
        <EmptyState title="No categories" description="Add one above." />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {groups.map((g) => (
            <section key={g.type} aria-label={g.title}>
              <h3 className="mb-2 text-sm font-semibold">{g.title}</h3>
              <ul className="divide-y divide-line rounded-md border border-line">
                {categories.data.filter((c) => c.type === g.type).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{c.name}</span>
                    {c.isDefault ? (
                      <Badge>Built in</Badge>
                    ) : (
                      <button type="button" onClick={() => setDeleting(c)} aria-label={`Delete category ${c.name}`} className="rounded p-1.5 text-muted hover:bg-sunken hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete this category?"
        message={deleting ? `"${deleting.name}" will be removed. If transactions use it, the server may refuse.` : ''}
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}

/* ---------- page ---------- */
export default function Settings() {
  const { data: user } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()
  if (!user) return null

  return (
    <div className="space-y-6">
      <CardSection title="Profile" description="Your name and sign-in email."><ProfileForm key={user.id + user.email + user.name} user={user} /></CardSection>
      <CardSection title="Appearance" description="Choose how FINNOTE looks. It is saved to your profile."><Appearance /></CardSection>
      <CardSection title="Password"><PasswordForm /></CardSection>
      <CardSection title="Categories" description="Built-in categories are shared and read-only. You can add your own."><Categories /></CardSection>
      <CardSection title="Session">
        <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })}>
          <LogOut aria-hidden className="size-4" /> Log out
        </Button>
      </CardSection>
    </div>
  )
}
