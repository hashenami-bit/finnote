import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { registerSchema, type RegisterInput } from '@finnote/shared'
import { Button, FormError, Input } from '@/components/ui'
import { useRegister } from '@/hooks/useAuth'
import { useToast } from '@/components/ui/Toast'
import { applyApiError } from '@/lib/forms'
import { AuthLayout } from './AuthLayout'

export default function Register() {
  const navigate = useNavigate()
  const toast = useToast()
  const registerUser = useRegister()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    registerUser.mutate(values, {
      onSuccess: (user) => {
        toast.success(`Welcome to FINNOTE, ${user.name.split(' ')[0]}. Start by adding an account.`)
        navigate('/accounts', { replace: true })
      },
      onError: (e) => setFormError(applyApiError(e, setError, ['name', 'email', 'password'])),
    })
  })

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free to use. Takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent-text underline underline-offset-2">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Input label="Name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" loading={registerUser.isPending} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
