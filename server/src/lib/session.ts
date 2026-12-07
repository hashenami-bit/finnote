import { createHmac, randomBytes } from 'node:crypto'
import type { Response } from 'express'
import { env, isProduction } from '../config/env.js'
import { prisma } from './prisma.js'

/**
 * In production the cookie uses the "__Host-" prefix: the browser then only accepts it
 * over HTTPS, without a Domain attribute and with Path=/ - so subdomains cannot overwrite it.
 */
export const SESSION_COOKIE = isProduction ? '__Host-finnote_session' : 'finnote_session'
const SESSION_MS = env.SESSION_DAYS * 24 * 60 * 60 * 1000
/** Extend a session at most once per hour, so not every request writes to the database. */
const ROLL_AFTER_MS = 60 * 60 * 1000
/** Hard limit: even an active session ends 30 days after login. */
const ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000

/** The database stores only this keyed hash, so a leaked sessions table cannot be used to log in. */
export function hashToken(token: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(token).digest('hex')
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_MS)
  await prisma.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } })
  return { token, expiresAt }
}

export async function findSession(token: string) {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  if (!session) return null
  const tooOld = Date.now() - session.createdAt.getTime() > ABSOLUTE_MS
  if (session.expiresAt.getTime() <= Date.now() || tooOld) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined)
    return null
  }
  if (Date.now() - session.lastSeenAt.getTime() > ROLL_AFTER_MS) {
    const expiresAt = new Date(Date.now() + SESSION_MS)
    await prisma.session.update({
      where: { id: session.id },
      data: { lastSeenAt: new Date(), expiresAt },
    })
    session.expiresAt = expiresAt
  }
  return session
}

/** Ends every session of the user and starts a fresh one (used after password/email changes). */
export async function rotateSessions(userId: string): Promise<{ token: string; expiresAt: Date }> {
  await prisma.session.deleteMany({ where: { userId } })
  return createSession(userId)
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true, // JavaScript in the page cannot read it (protects against XSS token theft)
    secure: isProduction, // only sent over HTTPS in production
    sameSite: 'lax', // not sent on cross-site POST/PATCH/DELETE (CSRF defence)
    path: '/',
    expires: expiresAt,
  })
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/' })
}

/** Deletes expired sessions. Called at start-up and once a day. */
export async function purgeExpiredSessions(): Promise<number> {
  const { count } = await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  return count
}
