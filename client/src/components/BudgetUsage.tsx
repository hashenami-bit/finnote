import type { Budget } from '@finnote/shared'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { ProgressBar } from '@/components/ui'
import { formatMoney } from '@/lib/format'
import { fromCents, toCents } from '@/lib/money'

/** One budget: name, spent / limit, bar, and a text + icon status (never colour alone). */
export function BudgetUsage({ budget }: { budget: Budget }) {
  // Compare in cents so "spent == limit" is not called "over"
  const diff = toCents(budget.spentAmount) - toCents(budget.limitAmount)
  const over = diff > 0n
  const atLimit = diff === 0n && toCents(budget.limitAmount) > 0n
  const near = !over && !atLimit && budget.usedPercent >= 80
  const overBy = fromCents(toCents(budget.spentAmount) - toCents(budget.limitAmount))
  return (
    <div>
      {/* Wraps onto two lines in narrow cards, so the category name is never cut to "F…" */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="min-w-0 text-sm font-medium break-words">{budget.category.name}</p>
        <p className="num text-xs text-muted">
          {formatMoney(budget.spentAmount)} of {formatMoney(budget.limitAmount)}
        </p>
      </div>
      <ProgressBar
        className="mt-2"
        value={budget.usedPercent}
        tone={over ? 'danger' : near || atLimit ? 'warn' : 'accent'}
        label={`${budget.category.name} budget used`}
      />
      <p className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${over ? 'text-danger' : near || atLimit ? 'text-warn' : 'text-muted'}`}>
        {over ? (
          <>
            <AlertTriangle aria-hidden className="size-3.5" />
            Over budget by {formatMoney(overBy)} ({Math.round(budget.usedPercent)}% used)
          </>
        ) : atLimit ? (
          <>
            <AlertTriangle aria-hidden className="size-3.5" />
            Limit reached ({Math.round(budget.usedPercent)}% used)
          </>
        ) : (
          <>
            {near ? <AlertTriangle aria-hidden className="size-3.5" /> : <CheckCircle2 aria-hidden className="size-3.5" />}
            {near ? 'Close to the limit: ' : 'On track: '}
            {formatMoney(budget.remainingAmount)} left ({Math.round(budget.usedPercent)}% used)
          </>
        )}
      </p>
    </div>
  )
}
