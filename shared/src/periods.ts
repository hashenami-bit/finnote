/** Date-range presets used by the dashboard and analytics filters. Dates are local YYYY-MM-DD. */
export const periodPresets = ['this-week', 'this-month', 'previous-month', 'last-3-months', 'custom'] as const
export type PeriodPreset = (typeof periodPresets)[number]

export const periodLabels: Record<PeriodPreset, string> = {
  'this-week': 'This week',
  'this-month': 'This month',
  'previous-month': 'Previous month',
  'last-3-months': 'Last 3 months',
  custom: 'Custom range',
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Returns the inclusive [from, to] range for a preset. Weeks start on Monday. */
export function rangeForPreset(
  preset: Exclude<PeriodPreset, 'custom'>,
  today: Date = new Date(),
): { from: string; to: string } {
  const y = today.getFullYear()
  const m = today.getMonth()
  switch (preset) {
    case 'this-week': {
      const dayIndex = (today.getDay() + 6) % 7 // Monday = 0
      const start = new Date(y, m, today.getDate() - dayIndex)
      const end = new Date(y, m, today.getDate() - dayIndex + 6)
      return { from: toIsoDate(start), to: toIsoDate(end) }
    }
    case 'this-month':
      return { from: toIsoDate(new Date(y, m, 1)), to: toIsoDate(new Date(y, m + 1, 0)) }
    case 'previous-month':
      return { from: toIsoDate(new Date(y, m - 1, 1)), to: toIsoDate(new Date(y, m, 0)) }
    case 'last-3-months':
      return { from: toIsoDate(new Date(y, m - 2, 1)), to: toIsoDate(new Date(y, m + 1, 0)) }
  }
}
