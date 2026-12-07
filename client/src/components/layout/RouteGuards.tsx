import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { ErrorState } from '@/components/ui'
import { Skeleton } from '@/components/ui'
import { useMe } from '@/hooks/useAuth'

function FullPageLoading() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-6 w-32" />
    </div>
  )
}

/** Only for logged-in users. Others are sent to /login and come back afterwards (?next=). */
export function ProtectedRoute() {
  const { data: user, isPending, isError, error, refetch } = useMe()
  const location = useLocation()
  if (isPending) return <FullPageLoading />
  if (isError) return <ErrorState error={error} onRetry={() => void refetch()} title="Could not check your session" />
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return <Outlet />
}

/** Login and register pages: logged-in users go straight to the dashboard (or ?next=). */
export function PublicOnlyRoute() {
  const { data: user, isPending } = useMe()
  const [params] = useSearchParams()
  if (isPending) return <FullPageLoading />
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />
  return <Outlet />
}

/** Only allow in-app paths, so ?next= cannot send people to another website. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}
