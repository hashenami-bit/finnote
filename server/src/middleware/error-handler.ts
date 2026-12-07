import type { NextFunction, Request, Response } from 'express'
import { Prisma } from '../generated/prisma/client.js'
import { isProduction } from '../config/env.js'
import { HttpError } from '../utils/http-error.js'

function send(res: Response, status: number, code: string, message: string, details?: unknown) {
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } })
}

/** Last middleware: turns every thrown error into the standard { error: { code, message } } body. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return send(res, err.status, err.code, err.message, err.details)

  // Errors from express.json(): bad JSON or body too large
  const e = err as { type?: string; status?: number }
  if (e?.type === 'entity.too.large') return send(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large')
  if (e?.type === 'entity.parse.failed') return send(res, 400, 'INVALID_JSON', 'Request body is not valid JSON')

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(res, 409, 'CONFLICT', 'A record with these details already exists')
    if (err.code === 'P2003') return send(res, 409, 'CONFLICT', 'This record is still used by other records')
    if (err.code === 'P2025') return send(res, 404, 'NOT_FOUND', 'Record not found')
  }

  // Unknown error: log it on the server (no request body, so no passwords or amounts) and hide details
  // In production only a short summary is logged: Prisma errors can contain query values
  // (emails, amounts) that must not end up in the hosting provider's logs.
  if (isProduction) {
    const e2 = err as { name?: string; code?: string; message?: string }
    console.error(`[error] ${req.method} ${req.path} ${e2?.name ?? 'Error'} ${e2?.code ?? ''} ${String(e2?.message ?? '').split('\n')[0]?.slice(0, 200)}`)
  } else {
    console.error(`[error] ${req.method} ${req.originalUrl}`, err)
  }
  return send(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again')
}
