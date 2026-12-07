import { Info } from 'lucide-react'
import { CategoryChart } from '@/components/charts/CategoryChart'
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart'
import { TrendChart } from '@/components/charts/TrendChart'
import { GoalProgress } from '@/components/GoalProgress'
import { PageIntro } from '@/components/layout/PageIntro'
import { ButtonLink, CardSection, EmptyState, ErrorState, SkeletonRows, Table, Td, Th } from '@/components/ui'
import { useDateRange } from '@/context/DateRangeContext'
import { useAccountActivity, useCategoryTotals, useIncomeExpenses, useTrends } from '@/hooks/useAnalytics'
import { useGoals } from '@/hooks/useGoals'
import { formatMoney } from '@/lib/format'
import { toCents } from '@/lib/money'

export default function Analytics() {
  const { from, to } = useDateRange()
  const range = { from, to }
  const series = useIncomeExpenses(range)
  const categories = useCategoryTotals(range)
  const trends = useTrends(range)
  const accounts = useAccountActivity(range)
  const goals = useGoals()
  const activeGoals = (goals.data ?? []).filter((g) => g.status === 'ACTIVE')

  return (
    <div className="space-y-6">
      <PageIntro>
        <span className="inline-flex items-start gap-2">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>Transfers between your own accounts are never counted as income or expenses. All amounts are in soʻm.</span>
        </span>
      </PageIntro>

      <IncomeExpenseChart series={series.data} isPending={series.isPending} isError={series.isError} error={series.error} onRetry={() => void series.refetch()} />

      <div className="grid gap-4 lg:grid-cols-2">
        <CategoryChart totals={categories.data} isPending={categories.isPending} isError={categories.isError} error={categories.error} onRetry={() => void categories.refetch()} />
        <TrendChart points={trends.data} isPending={trends.isPending} isError={trends.isError} error={trends.error} onRetry={() => void trends.refetch()} />
      </div>

      <CardSection title="Account activity" description="What moved through each account in this period">
        {accounts.isPending ? (
          <SkeletonRows rows={3} />
        ) : accounts.isError ? (
          <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} />
        ) : accounts.data.length === 0 ? (
          <EmptyState title="No accounts yet" description="Add an account to see its activity." action={<ButtonLink to="/accounts" size="sm">Add an account</ButtonLink>} />
        ) : (
          <Table caption="Account activity for the selected period">
            <thead>
              <tr>
                <Th>Account</Th>
                <Th className="text-right">Income</Th>
                <Th className="text-right">Expenses</Th>
                <Th className="text-right">Transfers in</Th>
                <Th className="text-right">Transfers out</Th>
                <Th className="text-right">Balance now</Th>
              </tr>
            </thead>
            <tbody>
              {accounts.data.map((a) => (
                <tr key={a.accountId}>
                  <Td className="font-medium">{a.name}</Td>
                  <Td className="num whitespace-nowrap text-right">{formatMoney(a.income)}</Td>
                  <Td className="num whitespace-nowrap text-right">{formatMoney(a.expenses)}</Td>
                  <Td className="num whitespace-nowrap text-right">{formatMoney(a.transfersIn)}</Td>
                  <Td className="num whitespace-nowrap text-right">{formatMoney(a.transfersOut)}</Td>
                  <Td className="num whitespace-nowrap text-right font-medium">{formatMoney(a.balance)}{toCents(a.balance) < 0n && ' (overdrawn)'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </CardSection>

      <CardSection title="Savings progress" description="Active goals">
        {goals.isPending ? (
          <SkeletonRows rows={2} />
        ) : goals.isError ? (
          <ErrorState error={goals.error} onRetry={() => void goals.refetch()} />
        ) : activeGoals.length === 0 ? (
          <EmptyState title="No active goals" description="Create a savings goal to track your progress here." action={<ButtonLink to="/goals" size="sm">Create a goal</ButtonLink>} />
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2">
            {activeGoals.map((g) => (
              <li key={g.id}>
                <p className="mb-1.5 text-sm font-medium">{g.name}</p>
                <GoalProgress goal={g} />
              </li>
            ))}
          </ul>
        )}
      </CardSection>
    </div>
  )
}
