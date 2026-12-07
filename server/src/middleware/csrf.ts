import type { NextFunction, Request, Response } from 'express'
import { allowedOrigins } from '../config/env.js'
import { HttpError } from '../utils/http-error.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
export const CSRF_HEADER = 'x-requested-with'
export const CSRF_HEADER_VALUE = 'FINNOTE'

/**
 * CSRF defence for cookie-based sessions (OWASP "custom request header" + "verify origin"):
 * 1. State-changing requests must send the header X-Requested-With: FINNOTE.
 *    A plain HTML form on another site cannot add custom headers, and a cross-site fetch()
 *    with one triggers a CORS preflight, which this server does not approve.
 * 2. If the browser sends an Origin header, it must be this site or an allowed dev origin.
 * The SameSite=Lax cookie is a third layer.
 */
export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next()

  if (req.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) {
    throw new HttpError(403, 'CSRF_REJECTED', 'Request blocked: missing security header')
  }
  const origin = req.get('origin')
  if (origin) {
    const self = `${req.protocol}://${req.get('host')}`
    if (origin !== self && !allowedOrigins.includes(origin)) {
      throw new HttpError(403, 'CSRF_REJECTED', 'Request blocked: origin not allowed')
    }
  }
  next()
}
