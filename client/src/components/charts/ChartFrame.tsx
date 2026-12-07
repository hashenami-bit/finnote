import { useState, type ReactNode } from 'react'
import { BarChart3, Table2 } from 'lucide-react'
import { Button, CardSection, EmptyState, ErrorState, LoadingRegion, Skeleton } from '@/components/ui'
import { useTheme } from '@/context/ThemeContext'

/** Colours used by every chart. Income = black (white in dark mode). Expenses = brand red (and hatched / dashed, so colour is not the only clue). */
export function useChartColors() {
  const { resolved } = useTheme()
  return resolved === 'dark'
    ? { income: '#f2f2f0', expense: '#f87171', grid: '#2a2a2d', text: '#a3a3a8', tooltipBg: '#151516' }
    : { income: '#111110', expense: '#d92d20', grid: '#e4e4e1', text: '#5c5c58', tooltipBg: '#ffffff' }
}

interface Props {
  title: string
  description?: string
  /** One-sentence summary read by screen readers instead of the drawing. */
  summary: string
  isPending: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  empty: boolean
  emptyTitle: string
  emptyText: string
  chart: ReactNode
  /** The same data as a table: the accessible alternative to the chart. */
  table: ReactNode
  className?: string
}

/** Card around a chart: handles loading / error / empty, and lets the user switch to a data table. */
export function ChartFrame(p: Props) {
  const [asTable, setAsTable] = useState(false)
  const showToggle = !p.isPending && !p.isError && !p.empty
  return (
    <CardSection
      title={p.title}
      description={p.description}
      className={p.className}
      action={
        showToggle ? (
          <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable((v) => !v)}>
            {asTable ? <BarChart3 aria-hidden className="size-4" /> : <Table2 aria-hidden className="size-4" />}
            {asTable ? 'Show chart' : 'Show table'}
          </Button>
        ) : undefined
      }
    >
      {p.isPending ? (
        <LoadingRegion label={`Loading ${p.title}`}>
          <Skeleton className="h-64 w-full" />
        </LoadingRegion>
      ) : p.isError ? (
        <ErrorState error={p.error} onRetry={p.onRetry} />
      ) : p.empty ? (
        <EmptyState icon={<BarChart3 className="size-5" />} title={p.emptyTitle} description={p.emptyText} />
      ) : asTable ? (
        <div className="max-h-72 overflow-auto">{p.table}</div>
      ) : (
        <div role="img" aria-label={p.summary} className="h-64 w-full text-xs">
          {p.chart}
        </div>
      )}
    </CardSection>
  )
}
