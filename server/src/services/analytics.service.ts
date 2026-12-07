import type {
  AccountActivity,
  AnalyticsQuery,
  CategoryTotal,
  IncomeExpenseSeries,
  Overview,
  TransactionType,
  TrendPoint,
} from '@finnote/shared'
import { addMonths, formatDate, parseDate, todayIso } from '../lib/dates.js'
import { Decimal, money, percent } from '../lib/money.js'
import { prisma } from '../lib/prisma.js'
import { getBalances } from './balance.service.js'

/*
 * All sums are calculated by PostgreSQL (SUM over NUMERIC, exact decimals) with parameterized
 * queries. Money is cast to text (::text) and read back as a Decimal, never as a JS float.
 * Dates are passed as "YYYY-MM-DD" text and cast with ::date.
 * Transfers are never part of income or expenses: they live in their own table.
 */

const DAY_BUCKET_LIMIT_DAYS = 62

export async function overview(userId: string, q: AnalyticsQuery): Promise<Overview> {
  const [sums, balances] = await Promise.all([
    prisma.$queryRaw<{ income: string; expenses: string; count: number }[]>`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME'), 0)::text AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE'), 0)::text AS expenses,
        COUNT(*)::int AS count
      FROM transactions
      WHERE user_id = ${userId}::uuid
        AND transaction_date BETWEEN ${q.from}::date AND ${q.to}::date`,
    getBalances(userId),
  ])
  const row = sums[0]!
  const income = new Decimal(row.income)
  const expenses = new Decimal(row.expenses)
  const net = income.minus(expenses)
  const totalBalance = [...balances.values()].reduce((sum, b) => sum.plus(b.balance), new Decimal(0))

  return {
    from: q.from,
    to: q.to,
    totalBalance: money(totalBalance),
    income: money(income),
    expenses: money(expenses),
    netCashFlow: money(net),
    savingsRate: income.isZero() ? null : net.div(income).mul(100).toDecimalPlaces(1).toNumber(),
    accountCount: balances.size,
    transactionCount: Number(row.count),
  }
}

interface SeriesRow {
  period: string
  income: string
  expenses: string
}

export async function incomeExpenses(userId: string, q: AnalyticsQuery): Promise<IncomeExpenseSeries> {
  const days = (parseDate(q.to).getTime() - parseDate(q.from).getTime()) / 86_400_000 + 1
  const byDay = days <= DAY_BUCKET_LIMIT_DAYS

  // generate_series makes one row per day/month, so empty buckets still appear (as 0.00).
  const rows = byDay
    ? await prisma.$queryRaw<SeriesRow[]>`
        SELECT to_char(b.bucket, 'YYYY-MM-DD') AS period,
          COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'INCOME'), 0)::text AS income,
          COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0)::text AS expenses
        FROM generate_series(${q.from}::timestamp, ${q.to}::timestamp, interval '1 day') AS b(bucket)
        LEFT JOIN transactions t
          ON t.user_id = ${userId}::uuid AND t.transaction_date = b.bucket::date
        GROUP BY b.bucket ORDER BY b.bucket`
    : await prisma.$queryRaw<SeriesRow[]>`
        SELECT to_char(b.bucket, 'YYYY-MM-DD') AS period,
          COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'INCOME'), 0)::text AS income,
          COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0)::text AS expenses
        FROM generate_series(date_trunc('month', ${q.from}::timestamp), ${q.to}::timestamp, interval '1 month') AS b(bucket)
        LEFT JOIN transactions t
          ON t.user_id = ${userId}::uuid
         AND t.transaction_date >= b.bucket::date
         AND t.transaction_date < (b.bucket + interval '1 month')::date
         AND t.transaction_date BETWEEN ${q.from}::date AND ${q.to}::date
        GROUP BY b.bucket ORDER BY b.bucket`

  return {
    granularity: byDay ? 'day' : 'month',
    points: rows.map((r) => ({ period: r.period, income: money(r.income), expenses: money(r.expenses) })),
  }
}

export async function categoryTotals(userId: string, q: AnalyticsQuery, type: TransactionType): Promise<CategoryTotal[]> {
  const rows = await prisma.$queryRaw<{ category_id: string | null; name: string; total: string }[]>`
    SELECT t.category_id::text AS category_id,
           COALESCE(c.name, 'Uncategorized') AS name,
           SUM(t.amount)::text AS total
    FROM transactions t
    LEFT JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = ${userId}::uuid
      AND t.type = ${type}::"TransactionType"
      AND t.transaction_date BETWEEN ${q.from}::date AND ${q.to}::date
    GROUP BY t.category_id, c.name
    ORDER BY SUM(t.amount) DESC, name ASC`
  const grand = rows.reduce((sum, r) => sum.plus(r.total), new Decimal(0))
  return rows.map((r) => ({
    categoryId: r.category_id,
    name: r.name,
    total: money(r.total),
    percent: percent(new Decimal(r.total), grand),
  }))
}

/** Last `months` calendar months including the current one, oldest first, zero-filled. */
export async function trends(userId: string, months: number): Promise<TrendPoint[]> {
  const today = parseDate(todayIso())
  const firstMonth = addMonths(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)), -(months - 1))
  const start = formatDate(firstMonth)
  const rows = await prisma.$queryRaw<{ month: string; income: string; expenses: string }[]>`
    SELECT to_char(b.bucket, 'YYYY-MM') AS month,
      COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'INCOME'), 0)::text AS income,
      COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0)::text AS expenses
    FROM generate_series(${start}::timestamp, ${start}::timestamp + make_interval(months => ${months - 1}), interval '1 month') AS b(bucket)
    LEFT JOIN transactions t
      ON t.user_id = ${userId}::uuid
     AND t.transaction_date >= b.bucket::date
     AND t.transaction_date < (b.bucket + interval '1 month')::date
    GROUP BY b.bucket ORDER BY b.bucket`
  return rows.map((r) => ({ month: r.month, income: money(r.income), expenses: money(r.expenses) }))
}

/** Per-account income, expenses and transfers inside the range, plus the current balance. */
export async function accountActivity(userId: string, q: AnalyticsQuery): Promise<AccountActivity[]> {
  const [rows, balances] = await Promise.all([
    prisma.$queryRaw<
      { id: string; name: string; income: string; expenses: string; transfers_in: string; transfers_out: string }[]
    >`
      SELECT a.id::text AS id, a.name,
        COALESCE((SELECT SUM(t.amount) FROM transactions t
                  WHERE t.account_id = a.id AND t.type = 'INCOME'
                    AND t.transaction_date BETWEEN ${q.from}::date AND ${q.to}::date), 0)::text AS income,
        COALESCE((SELECT SUM(t.amount) FROM transactions t
                  WHERE t.account_id = a.id AND t.type = 'EXPENSE'
                    AND t.transaction_date BETWEEN ${q.from}::date AND ${q.to}::date), 0)::text AS expenses,
        COALESCE((SELECT SUM(tr.amount) FROM transfers tr
                  WHERE tr.destination_account_id = a.id
                    AND tr.transfer_date BETWEEN ${q.from}::date AND ${q.to}::date), 0)::text AS transfers_in,
        COALESCE((SELECT SUM(tr.amount) FROM transfers tr
                  WHERE tr.source_account_id = a.id
                    AND tr.transfer_date BETWEEN ${q.from}::date AND ${q.to}::date), 0)::text AS transfers_out
      FROM accounts a
      WHERE a.user_id = ${userId}::uuid
      ORDER BY a.name`,
    getBalances(userId),
  ])
  return rows.map((r) => ({
    accountId: r.id,
    name: r.name,
    income: money(r.income),
    expenses: money(r.expenses),
    transfersIn: money(r.transfers_in),
    transfersOut: money(r.transfers_out),
    balance: money(balances.get(r.id)?.balance),
  }))
}
