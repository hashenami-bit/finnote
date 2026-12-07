import type { z } from 'zod'
import { HttpError } from './http-error.js'

/**
 * Validates untrusted input (body, query or params) with a Zod schema.
 * Returns typed, cleaned data or throws a 400 error listing every problem field.
 */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Some fields are invalid',
      result.error.issues.map((i) => ({ path: i.path.join('.') || '(root)', message: i.message })),
    )
  }
  return result.data
}
