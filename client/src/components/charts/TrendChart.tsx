import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TrendPoint } from '@finnote/shared'
import { Table, Td, Th } from '@/components/ui'
import { formatCompact, formatMonthShort, formatMoney } from '@/lib/format'
import { ChartFrame, useChartColors } from './ChartFrame'

interface Props {
  points?: TrendPoint[]
  isPending: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  className?: string
}

/** Last months of income (solid line, circles) and expenses (dashed line, squares). */
export function TrendChart({ points, ...state }: Props) {
  const c = useChartColors()
  const data = (points ?? []).map((p) => ({ name: formatMonthShort(p.month), Income: Number(p.income), Expenses: Number(p.expenses) }))
  const total = data.reduce((s, d) => s + d.Income + d.Expenses, 0)

  return (
    <ChartFrame
      {...state}
      title="Monthly trends"
      description="Last 6 months"
      summary={`Line chart of monthly income and expenses for the last ${data.length} months. Use "Show table" for the exact numbers.`}
      empty={data.length === 0 || total === 0}
      emptyTitle="No trend yet"
      emptyText="Trends appear after you record income or expenses."
      chart={
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 16, left: 0 }}>
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="name" tick={{ fill: c.text }} tickLine={false} axisLine={{ stroke: c.grid }}
              label={{ value: 'Month', position: 'insideBottom', offset: -12, fill: c.text }} />
            <YAxis tick={{ fill: c.text }} tickLine={false} axisLine={false} width={64} tickFormatter={formatCompact}
              label={{ value: 'Amount (soʻm)', angle: -90, position: 'insideLeft', fill: c.text, style: { textAnchor: 'middle' } }} />
            <Tooltip
              formatter={(v) => formatMoney(Number(v))}
              contentStyle={{ background: c.tooltipBg, border: `1px solid ${c.grid}`, borderRadius: 8, fontSize: 12 }}
            />
            <Legend verticalAlign="top" height={28} />
            <Line type="monotone" dataKey="Income" stroke={c.income} strokeWidth={2} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="Expenses" stroke={c.expense} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      }
      table={
        <Table caption="Monthly income and expenses">
          <thead>
            <tr>
              <Th>Month</Th>
              <Th className="text-right">Income</Th>
              <Th className="text-right">Expenses</Th>
            </tr>
          </thead>
          <tbody>
            {(points ?? []).map((p) => (
              <tr key={p.month}>
                <Td>{formatMonthShort(p.month)}</Td>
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
