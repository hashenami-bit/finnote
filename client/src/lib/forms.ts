import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/services/api'

/**
 * Put server validation errors next to the right form fields.
 * Returns a general message for anything that could not be matched to a field.
 */
export function applyApiError<T extends FieldValues>(
  e: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (!(e instanceof ApiError)) return 'Something went wrong. Please try again.'
  let unmatched = e.details.length === 0
  for (const d of e.details) {
    const name = d.path.split('.')[0] ?? ''
    if (fields.includes(name)) setError(name as Path<T>, { type: 'server', message: d.message })
    else unmatched = true
  }
  return unmatched ? e.message : null
}
