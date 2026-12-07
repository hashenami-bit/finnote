import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { IncomeExpenseSeries } from '@finnote/shared'
import { Table, Td, Th } from '@/components/ui'
import { formatCompact, formatDate, formatMonthShort, formatMoney } from '@/lib/format'
import { sumMoney, toCents } from '@/lib/money'
import { ChartFrame, useChartColors } from './ChartFrame'

interface Props {
  series?: IncomeExpenseSeries
  isPending: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  className?: string
}

export function IncomeExpenseChart({ series, ...state }: Props) {
  const c = useChartColors()
  const byMonth = series?.granularity === 'month'
  const label = (period: string) => (byMonth ? formatMonthShort(period) : formatDate(period).replace(/ \d{4}$/, ''))
  const data = (series?.points ?? []).map((p) => ({
    name: label(p.period),
    Income: Number(p.income),
    Expenses: Number(p.expenses),
  }))
  // Totals are summed in whole cents (BigInt), not floats; Number() is only for drawing bars
  const totalIncome = sumMoney((series?.points ?? []).map((p) => p.income))
  const totalExpenses = sumMoney((series?.points ?? []).map((p) => p.expenses))

  return (
    <ChartFrame
      {...state}
      title="Income vs expenses"
      description={byMonth ? 'By month' : 'By day'}
      summary={`Bar chart of income and expenses ${byMonth ? 'by month' : 'by day'}. Total income ${formatMoney(totalIncome)}, total expenses ${formatMoney(totalExpenses)}. Use "Show table" for the exact numbers.`}
      empty={!series || (toCents(totalIncome) === 0n && toCents(totalExpenses) === 0n)}
      emptyTitle="No income or expenses in this period"
      emptyText="Add a transaction, or choose a longer period, to see this chart."
      chart={
        <ResponsiveContainer width="100%" height="100%">
          {/* barGap 1: with 31 days on a narrow screen the default gap left 1-pixel bars */}
          <BarChart data={data} barGap={1} margin={{ top: 8, right: 8, bottom: 16, left: 0 }}>
            <defs>
              {/* Diagonal stripes make "Expenses" recognisable without colour */}
              <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill={c.tooltipBg} />
                <rect width="3" height="6" fill={c.expense} />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="name" tick={{ fill: c.text }} tickLine={false} axisLine={{ stroke: c.grid }} minTickGap={12}
              label={{ value: byMonth ? 'Month' : 'Date', position: 'insideBottom', offset: -12, fill: c.text }} />
            <YAxis tick={{ fill: c.text }} tickLine={false} axisLine={false} width={64} tickFormatter={formatCompact}
              label={{ value: 'Amount (soʻm)', angle: -90, position: 'insideLeft', fill: c.text, style: { textAnchor: 'middle' } }} />
            <Tooltip
              formatter={(v) => formatMoney(Number(v))}
              contentStyle={{ background: c.tooltipBg, border: `1px solid ${c.grid}`, borderRadius: 8, fontSize: 12 }}
              cursor={{ fill: c.grid, opacity: 0.4 }}
            />
            <Legend verticalAlign="top" height={28} />
            <Bar dataKey="Income" fill={c.income} radius={[3, 3, 0, 0]} />
            <Bar dataKey="Expenses" fill="url(#hatch)" stroke={c.expense} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      }
      table={
        <Table caption="Income and expenses over time">
          <thead>
            <tr>
              <Th>{byMonth ? 'Month' : 'Date'}</Th>
              <Th className="text-right">Income</Th>
              <Th className="text-right">Expenses</Th>
            </tr>
          </thead>
          <tbody>
            {(series?.points ?? []).map((p) => (
              <tr key={p.period}>
                <Td>{byMonth ? formatMonthShort(p.period) : formatDate(p.period)}</Td>
                <Td className="num text-right">{formatMoney(p.income)}</Td>
                <Td className="num text-right">{formatMoney(p.expenses)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      }
    />
  )
}
