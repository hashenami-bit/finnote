import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { CategoryTotal } from '@finnote/shared'
import { Table, Td, Th } from '@/components/ui'
import { formatCompact, formatMoney } from '@/lib/format'
import { ChartFrame, useChartColors } from './ChartFrame'

interface Props {
  totals?: CategoryTotal[]
  isPending: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  className?: string
}

/** Expenses by category as horizontal bars. Each bar is labelled with its percentage. */
export function CategoryChart({ totals, ...state }: Props) {
  const c = useChartColors()
  const rows = (totals ?? []).slice(0, 8)
  const data = rows.map((t) => ({ name: t.name, value: Number(t.total), percent: t.percent }))
  const top = rows[0]

  return (
    <ChartFrame
      {...state}
      title="Expenses by category"
      summary={
        top
          ? `Bar chart of expenses by category. The largest is ${top.name} at ${top.percent}% (${formatMoney(top.total)}). Use "Show table" for all categories.`
          : 'No expenses.'
      }
      empty={rows.length === 0}
      emptyTitle="No expenses in this period"
      emptyText="Expense categories will appear here once you record spending."
      chart={
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 44, bottom: 20, left: 0 }}>
            <CartesianGrid horizontal={false} stroke={c.grid} />
            <XAxis type="number" tick={{ fill: c.text }} tickLine={false} axisLine={{ stroke: c.grid }} tickFormatter={formatCompact}
              label={{ value: 'Amount (soʻm)', position: 'insideBottom', offset: -12, fill: c.text }} />
            <YAxis type="category" dataKey="name" width={96} tick={{ fill: c.text }} tickLine={false} axisLine={false}
              tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}...` : v)} />
            <Tooltip
              formatter={(v) => formatMoney(Number(v))}
              contentStyle={{ background: c.tooltipBg, border: `1px solid ${c.grid}`, borderRadius: 8, fontSize: 12 }}
              cursor={{ fill: c.grid, opacity: 0.4 }}
            />
            <Bar dataKey="value" name="Expenses" fill={c.expense} radius={[0, 3, 3, 0]}>
              <LabelList dataKey="percent" position="right" formatter={(v) => `${v}%`} fill={c.text} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      }
      table={
        <Table caption="Expenses by category">
          <thead>
            <tr>
              <Th>Category</Th>
              <Th className="text-right">Total</Th>
              <Th className="text-right">Share</Th>
            </tr>
          </thead>
          <tbody>
            {(totals ?? []).map((t) => (
              <tr key={t.categoryId ?? 'none'}>
                <Td>{t.name}</Td>
                <Td className="num text-right">{formatMoney(t.total)}</Td>
                <Td className="num text-right">{t.percent}%</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      }
    />
  )
}
