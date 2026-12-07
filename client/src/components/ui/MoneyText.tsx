import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/cn'
import { toCents } from '@/lib/money'

/**
 * Shows an amount. For income/expense the sign (+ / −) carries the meaning,
 * colour only adds emphasis.
 */
export function MoneyText({
  value,
  type,
  className,
}: {
  value: string
  type?: 'INCOME' | 'EXPENSE'
  className?: string
}) {
  const isZero = toCents(value) === 0n
  const sign = isZero ? '' : type === 'INCOME' ? '+' : type === 'EXPENSE' ? '−' : ''
  return (
    <span className={cn('num whitespace-nowrap', type === 'INCOME' && !isZero && 'text-accent-text', className)}>
      {sign}
      {formatMoney(value)}
    </span>
  )
}
