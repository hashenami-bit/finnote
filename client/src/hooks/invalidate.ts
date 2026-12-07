import type { QueryClient } from '@tanstack/react-query'

/** Anything that changes money must refresh every screen that shows money. */
export function invalidateMoney(qc: QueryClient) {
  for (const key of ['transactions', 'accounts', 'analytics', 'budgets', 'transfers', 'recurring']) {
    void qc.invalidateQueries({ queryKey: [key] })
  }
}
