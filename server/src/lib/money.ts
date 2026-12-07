import { Prisma } from '../generated/prisma/client.js'

export type Decimal = Prisma.Decimal
export const Decimal = Prisma.Decimal

/** Decimal (or numeric string) -> "1234.50". Always 2 decimal places, never floating point. */
export function money(value: Prisma.Decimal | string | number | null | undefined): string {
  if (value === null || value === undefined) return '0.00'
  return new Prisma.Decimal(value).toFixed(2)
}

/** Percentage part/whole with one decimal, clamped to 0..100. Returns 0 when whole is 0. */
export function percent(part: Prisma.Decimal, whole: Prisma.Decimal, clamp = true): number {
  if (whole.isZero()) return 0
  const p = part.div(whole).mul(100).toDecimalPlaces(1, Prisma.Decimal.ROUND_DOWN).toNumber()
  return clamp ? Math.min(100, Math.max(0, p)) : p
}
