import type { Budget, CategoryTotal, Overview } from '@finnote/shared'
import { formatMoney, formatMonth } from '@/lib/format'
import { fromCents, toCents } from '@/lib/money'

interface Insight {
  big: string
  text: string
}

/**
 * Builds up to three short facts in plain words from data the dashboard already loaded.
 * Simple rules, not AI: savings rate, biggest spending category, the fullest budget.
 */
export function buildInsights(
  overview: Overview | undefined,
  categories: CategoryTotal[] | undefined,
  budgets: Budget[] | undefined,
  month: string,
): Insight[] {
  const out: Insight[] = []

  if (overview && overview.savingsRate !== null) {
    const net = toCents(overview.netCashFlow)
    if (net >= 0n) {
      out.push({
        big: `${Math.round(overview.savingsRate)}%`,
        text: 'of your income was kept in this period.',
      })
    } else {
      out.push({
        big: formatMoney(fromCents(-net)),
        text: 'more was spent than earned in this period.',
      })
    }
  }

  // The server sends categories biggest first
  const top = categories?.find((c) => toCents(c.total) > 0n)
  if (top) {
    out.push({
      big: `${Math.round(top.percent)}%`,
      text: `of your spending went on ${top.name}, your biggest cost.`,
    })
  }

  // The budget closest to (or furthest over) its limit this month
  const fullest = (budgets ?? [])
    .filter((b) => Number.isFinite(b.usedPercent))
    .sort((a, b) => b.usedPercent - a.usedPercent)[0]
  if (fullest) {
    const left = toCents(fullest.limitAmount) - toCents(fullest.spentAmount)
    const name = fullest.category.name
    if (left < 0n) {
      out.push({
        big: formatMoney(fromCents(-left)),
        text: `over the ${name} budget for ${formatMonth(month)}.`,
      })
    } else {
      out.push({
        big: formatMoney(fromCents(left)),
        text: `left in the ${name} budget for ${formatMonth(month)}.`,
      })
    }
  }

  return out
}

/** A black strip with the facts above. Hidden when there is nothing to say yet. */
export function Insights({ items }: { items: Insight[] }) {
  if (items.length === 0) return null
  return (
    // "dark" switches the colour tokens inside, so text stays readable on black in both themes
    <section
      aria-labelledby="insights-title"
      className="dark rounded-lg bg-black p-5 text-ink sm:p-6"
    >
      <h2 id="insights-title" className="text-sm font-semibold text-accent-text">
        Insights
      </h2>
      <ul className="mt-3 grid gap-5 sm:grid-cols-3">
        {items.map((i) => (
          <li key={i.text} className="text-sm leading-relaxed text-muted">
            <span className="num block text-xl font-bold tracking-tight text-ink">{i.big}</span>
            {i.text}
          </li>
        ))}
      </ul>
    </section>
  )
}
