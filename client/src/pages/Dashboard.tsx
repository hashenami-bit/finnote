import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowDownRight, ArrowUpRight, Target, TrendingUp, Wallet } from 'lucide-react'
import { BudgetUsage } from '@/components/BudgetUsage'
import { CategoryChart } from '@/components/charts/CategoryChart'
import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart'
import { GoalProgress } from '@/components/GoalProgress'
import { buildInsights, Insights } from '@/components/Insights'
import {
  ButtonLink,
  Card,
  CardSection,
  EmptyState,
  ErrorState,
  LoadingRegion,
  MoneyText,
  Skeleton,
} from '@/components/ui'
import { useDateRange } from '@/context/DateRangeContext'
import { useBudgets } from '@/hooks/useBudgets'
import { useCategoryTotals, useIncomeExpenses, useOverview } from '@/hooks/useAnalytics'
import { useGoals } from '@/hooks/useGoals'
import { useTransactions } from '@/hooks/useTransactions'
import { currentMonth, formatDate, formatMonth, formatMoney } from '@/lib/format'

function Kpi({ label, value, note, icon }: { label: string; value: ReactNode; note: string; icon: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between text-muted">
        <h2 className="text-sm font-medium">{label}</h2>
        <span aria-hidden>{icon}</span>
      </div>
      <p className="num mt-2 text-xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </Card>
  )
}

export default function Dashboard() {
  const { from, to } = useDateRange()
  const range = { from, to }
  const overview = useOverview(range)
  const series = useIncomeExpenses(range)
  const categories = useCategoryTotals(range)
  const recent = useTransactions({ page: 1, pageSize: 6, sort: 'transactionDate', order: 'desc' })
  const goals = useGoals()
  const budgets = useBudgets(currentMonth())

  const o = overview.data
  const activeGoals = (goals.data ?? []).filter((g) => g.status === 'ACTIVE').slice(0, 3)
  const insights = buildInsights(o, categories.data, budgets.data, currentMonth())
  const topBudgets = [...(budgets.data ?? [])].sort((a, b) => b.usedPercent - a.usedPercent).slice(0, 4)

  return (
    <div className="space-y-6">
      {/* First-time users: one clear next step */}
      {o && o.accountCount === 0 && (
        <Card>
          <EmptyState
            icon={<Wallet className="size-5" />}
            title="Add your first account"
            description="An account is a place you keep money, like cash or a bank card. Add one, then record your income and expenses."
            action={<ButtonLink to="/accounts">Add an account</ButtonLink>}
          />
        </Card>
      )}

      {/* KPI cards */}
      {overview.isPending ? (
        <LoadingRegion label="Loading summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </LoadingRegion>
      ) : overview.isError ? (
        <Card>
          <ErrorState error={overview.error} onRetry={() => void overview.refetch()} title="Could not load your summary" />
        </Card>
      ) : o ? (
        <section aria-label="Summary for the selected period" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Total balance" value={formatMoney(o.totalBalance)} note="Across all accounts, right now" icon={<Wallet className="size-4" />} />
          <Kpi label="Income" value={<MoneyText value={o.income} type="INCOME" />} note="In the selected period" icon={<ArrowUpRight className="size-4" />} />
          <Kpi label="Expenses" value={<MoneyText value={o.expenses} type="EXPENSE" />} note="In the selected period" icon={<ArrowDownRight className="size-4" />} />
          <Kpi
            label="Net cash flow"
            value={formatMoney(o.netCashFlow)}
            note={o.savingsRate === null ? 'Income minus expenses' : `Income minus expenses. You kept ${Math.round(o.savingsRate)}% of income.`}
            icon={<TrendingUp className="size-4" />}
          />
        </section>
      ) : null}

      {/* Plain-language facts from the numbers above */}
      {o && o.accountCount > 0 && <Insights items={insights} />}

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <IncomeExpenseChart series={series.data} isPending={series.isPending} isError={series.isError} error={series.error} onRetry={() => void series.refetch()} />
        <CategoryChart totals={categories.data} isPending={categories.isPending} isError={categories.isError} error={categories.error} onRetry={() => void categories.refetch()} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Recent transactions */}
        <CardSection
          className="lg:col-span-3"
          title="Recent transactions"
          action={
            <Link to="/transactions" className="text-sm font-medium text-accent-text underline underline-offset-2">
              View all
            </Link>
          }
        >
          {recent.isPending ? (
            <LoadingRegion label="Loading recent transactions" className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </LoadingRegion>
          ) : recent.isError ? (
            <ErrorState error={recent.error} onRetry={() => void recent.refetch()} />
          ) : recent.data.data.length === 0 ? (
            <EmptyState title="No transactions yet" description="Record your first income or expense to see it here." action={<ButtonLink to="/transactions?new=1" size="sm">Add a transaction</ButtonLink>} />
          ) : (
            <ul className="divide-y divide-line">
              {recent.data.data.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="truncate text-xs text-muted">
                      {formatDate(t.transactionDate)} · {t.account.name}
                      {t.category ? ` · ${t.category.name}` : ''}
                    </p>
                  </div>
                  <MoneyText value={t.amount} type={t.type} className="text-sm font-medium" />
                </li>
              ))}
            </ul>
          )}
        </CardSection>

        <div className="space-y-4 lg:col-span-2">
          {/* Goals */}
          <CardSection
            title="Savings goals"
            action={
              <Link to="/goals" className="text-sm font-medium text-accent-text underline underline-offset-2">
                All goals
              </Link>
            }
          >
            {goals.isPending ? (
              <LoadingRegion label="Loading goals"><Skeleton className="h-16" /></LoadingRegion>
            ) : goals.isError ? (
              <ErrorState error={goals.error} onRetry={() => void goals.refetch()} />
            ) : activeGoals.length === 0 ? (
              <EmptyState icon={<Target className="size-5" />} title="No active goals" description="Save toward something specific." action={<ButtonLink to="/goals" size="sm">Create a goal</ButtonLink>} />
            ) : (
              <ul className="space-y-4">
                {activeGoals.map((g) => (
                  <li key={g.id}>
                    <p className="mb-1.5 truncate text-sm font-medium">{g.name}</p>
                    <GoalProgress goal={g} />
                  </li>
                ))}
              </ul>
            )}
          </CardSection>

          {/* Budgets */}
          <CardSection
            title="Budgets"
            description={formatMonth(currentMonth())}
            action={
              <Link to="/budgets" className="text-sm font-medium text-accent-text underline underline-offset-2">
                All budgets
              </Link>
            }
          >
            {budgets.isPending ? (
              <LoadingRegion label="Loading budgets"><Skeleton className="h-16" /></LoadingRegion>
            ) : budgets.isError ? (
              <ErrorState error={budgets.error} onRetry={() => void budgets.refetch()} />
            ) : topBudgets.length === 0 ? (
              <EmptyState title="No budgets this month" description="Set a spending limit for a category." action={<ButtonLink to="/budgets" size="sm">Set a budget</ButtonLink>} />
            ) : (
              <ul className="space-y-4">
                {topBudgets.map((b) => (
                  <li key={b.id}>
                    <BudgetUsage budget={b} />
                  </li>
                ))}
              </ul>
            )}
          </CardSection>
        </div>
      </div>
    </div>
  )
}
