/**
 * Calendar dates (PostgreSQL DATE) are handled as UTC midnight Date objects inside the server
 * and as "YYYY-MM-DD" strings in the API, so time zones never shift a date by one day.
 */
export function parseDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`)
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function todayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** "2026-12" -> Date of 2026-12-01 (UTC). */
export function parseMonth(month: string): Date {
  return parseDate(`${month}-01`)
}

export function formatMonth(d: Date): string {
  return d.toISOString().slice(0, 7)
}

/** Adds whole months, keeping the day where possible (Jan 31 + 1 month -> Feb 28/29). */
export function addMonths(d: Date, months: number): Date {
  const day = d.getUTCDate()
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1))
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(day, lastDay))
  return target
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000)
}
