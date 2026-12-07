import type { ReactNode } from 'react'

/** Line under the top bar: a short description on the left, page actions on the right. */
export function PageIntro({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-xl text-sm text-muted">{children}</p>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
