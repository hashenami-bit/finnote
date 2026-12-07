import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { loginSchema, type LoginInput } from '@finnote/shared'
import { Button, FormError, Input } from '@/components/ui'
import { safeNext } from '@/components/layout/RouteGuards'
import { useLogin } from '@/hooks/useAuth'
import { applyApiError } from '@/lib/forms'
import { AuthLayout } from './AuthLayout'

export default function Login() {
  const [params] = useSearchParams()
  const next = params.get('next')
  const navigate = useNavigate()
  const login = useLogin()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    login.mutate(values, {
      onSuccess: () => navigate(safeNext(next), { replace: true }),
      onError: (e) => setFormError(applyApiError(e, setError, ['email', 'password'])),
    })
  })

  return (
    <AuthLayout
      title="Log in"
      subtitle="Welcome back. Pick up where you left off."
      footer={
        <>
          New to FINNOTE?{' '}
          <Link to={next ? `/register?next=${encodeURIComponent(next)}` : '/register'} className="font-medium text-accent-text underline underline-offset-2">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <FormError message={formError} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" loading={login.isPending} className="w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  )
}
