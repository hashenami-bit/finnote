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
  const fallback = '/dashboard'
  // Backslashes and control characters can trick browsers ("/\\evil.com" acts like "//evil.com")
  // eslint-disable-next-line no-control-regex -- control characters are exactly what we reject
  if (!next || !next.startsWith('/') || /[\\\u0000-\u001f]/.test(next)) return fallback
  try {
    // Resolve it the same way the browser would and require our own origin
    const url = new URL(next, window.location.origin)
    if (url.origin !== window.location.origin) return fallback
    // Normalising can turn "/.//evil.com" into "//evil.com", so collapse repeated leading slashes
    return '/' + url.pathname.replace(/^\/+/, '') + url.search + url.hash
  } catch {
    return fallback
  }
}
