import type { NextFunction, Request, Response } from 'express'
import type { User } from '../generated/prisma/client.js'
import { SESSION_COOKIE, clearSessionCookie, findSession, setSessionCookie } from '../lib/session.js'
import { HttpError } from '../utils/http-error.js'

declare module 'express-serve-static-core' {
  interface Request {
    user?: User
    sessionId?: string
  }
}

/** Blocks the request with 401 unless it carries a valid, unexpired session cookie. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[SESSION_COOKIE]
  if (typeof token !== 'string' || token.length < 20 || token.length > 100) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in to continue')
  }
  const session = await findSession(token)
  if (!session) {
    clearSessionCookie(res)
    throw new HttpError(401, 'SESSION_EXPIRED', 'Your session has expired. Please log in again')
  }
  setSessionCookie(res, token, session.expiresAt)
  req.user = session.user
  req.sessionId = session.id
  next()
}

/** Returns the logged-in user. Only call inside routes protected by requireAuth. */
export function currentUser(req: Request): User {
  if (!req.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in to continue')
  return req.user
}
