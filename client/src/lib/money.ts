/** Money maths on strings, via whole cents as BigInt, so there is never a floating-point rounding error. */
export function toCents(value: string): bigint {
  const [int = '0', dec = ''] = value.trim().split('.')
  const cents = BigInt(int.replace('-', '') || '0') * 100n + BigInt((dec + '00').slice(0, 2))
  return value.trim().startsWith('-') ? -cents : cents
}

export function fromCents(c: bigint): string {
  const neg = c < 0n
  const abs = neg ? -c : c
  return `${neg ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`
}

export function sumMoney(values: string[]): string {
  return fromCents(values.reduce((s, v) => s + toCents(v), 0n))
}
