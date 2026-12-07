import type { Request } from 'express'
import { idSchema } from '@finnote/shared'
import { notFound } from './http-error.js'

/** Reads a UUID route parameter. A malformed id can never match a record, so it is a plain 404. */
export function idParam(req: Request, name = 'id'): string {
  const result = idSchema.safeParse(req.params[name])
  if (!result.success) throw notFound()
  return result.data
}
