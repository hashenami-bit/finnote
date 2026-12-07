const nums = (s: string) => s.split('-').map(Number) as [number, number, number]

// Display helpers. Money arrives as a string like "125000.50" and is never turned into a float for maths.

const groupFormat = new Intl.NumberFormat('en-US')

/** "1250000.5" -> "1 250 000.50"  (no currency suffix) */
export function formatNumber(value: string): string {
  const negative = value.startsWith('-')
  const [intPart = '0', decPart = ''] = value.replace('-', '').split('.')
  // BigInt keeps full precision for large amounts
  const grouped = groupFormat.format(BigInt(intPart || '0')).replace(/,/g, '\u00A0')
  const dec = decPart.replace(/0+$/, '') // drop trailing zeros
  const decimals = dec.length === 1 ? `${dec}0` : dec
  return `${negative && /[1-9]/.test(value) ? '-' : ''}${grouped}${decimals ? `.${decimals}` : ''}`
}

/** "1250000" -> "1 250 000 soʻm" */
export function formatMoney(value: string | number): string {
  return `${formatNumber(String(value))}\u00A0soʻm`
}

/** Short form for chart axes: 1200000 -> "1.2M" */
export function formatCompact(n: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

/** "2026-12-07" -> "7 Dec 2026" (parsed by hand so the time zone cannot shift the day) */
export function formatDate(iso: string): string {
  const [y, m, d] = nums(iso.slice(0, 10))
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** "2026-12" -> "December 2026" */
export function formatMonth(ym: string): string {
  const [y, m] = nums(ym.slice(0, 7))
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

export function formatMonthShort(ym: string): string {
  const [y, m] = nums(ym.slice(0, 7))
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function currentMonth(): string {
  return today().slice(0, 7)
}

/** Move a "YYYY-MM" month forwards or backwards. */
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = nums(ym)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Empty string -> null (for optional select/date inputs sent to the API). */
export const emptyToNull = (v: unknown) => (v === '' || v === undefined ? null : v)
