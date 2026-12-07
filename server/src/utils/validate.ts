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

/**
 * Like parse(), for PATCH bodies. The shared "optionalText" fields turn a missing value into
 * null, which would wipe a description the client never sent. So we keep only the keys that
 * were really in the request body, and reject an empty update.
 */
export function parsePatch<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const data = parse(schema, body) as Record<string, unknown>
  const sent = body && typeof body === 'object' ? Object.keys(body) : []
  const kept = Object.fromEntries(Object.entries(data).filter(([key]) => sent.includes(key)))
  if (Object.keys(kept).length === 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Nothing to update', [{ path: '(root)', message: 'Nothing to update' }])
  }
  return kept as z.output<S>
}
