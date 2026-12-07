import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { env } from '../config/env.js'

const json = (message: string) => ({ error: { code: 'RATE_LIMITED', message } })
const skip = () => env.NODE_ENV === 'test'

/** Login / register / password change: 10 attempts per 15 minutes per IP (slows password guessing). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: json('Too many attempts. Please wait 15 minutes and try again'),
  skip,
})

/** Register: 5 accounts per hour per IP, counting successes too (stops scripted sign-ups). */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: json('Too many sign-ups from this network. Please try again later'),
  skip,
})

const emailOf = (req: { body?: { email?: unknown } }) => {
  const email = req.body?.email
  return typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '-'
}

/**
 * Login, per email address, in two layers (failed attempts only, 15-minute window):
 * - 10 per email from the same IP (normal guessing protection);
 * - 100 per email from all IPs together (slows guessing spread over many IPs, but is high
 *   enough that a stranger cannot easily lock the real owner out).
 * The same 429 answer is used for every email, so it does not reveal which accounts exist.
 */
export const loginEmailIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${emailOf(req)}:${ipKeyGenerator(req.ip ?? '')}`,
  message: json('Too many attempts. Please wait 15 minutes and try again'),
  skip,
})

export const loginEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${emailOf(req)}`,
  message: json('Too many attempts. Please wait 15 minutes and try again'),
  skip,
})

/** Whole API: 600 requests per 15 minutes per IP. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: json('Too many requests. Please slow down'),
  skip,
})
