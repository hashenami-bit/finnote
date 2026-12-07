import { useEffect } from 'react'
import { ButtonLink } from '@/components/ui'
import { Logo } from '@/components/Logo'

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page not found - FINNOTE'
  }, [])
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <Logo className="mb-8" />
        <p className="num text-sm font-medium text-accent-text">Error 404</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page does not exist</h1>
        <p className="mx-auto mt-3 max-w-sm text-muted">The link may be old or mistyped. Go back to your dashboard or the home page.</p>
        <div className="mt-6 flex justify-center gap-3">
          <ButtonLink to="/dashboard">Go to dashboard</ButtonLink>
          <ButtonLink to="/" variant="secondary">
            Home page
          </ButtonLink>
        </div>
      </div>
    </main>
  )
}
