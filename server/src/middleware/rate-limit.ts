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

const LOGIN_WINDOW_MS = 15 * 60 * 1000
/** While an email's shared bucket is full, at most this many networks get their one extra try. */
export const MAX_LOCKOUT_PASSES = 50

/** Counts per key that reset after the login window. In memory, like the limiters' own store. */
class WindowCounter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>()
  constructor(private readonly windowMs: number) {
    setInterval(() => this.sweep(), windowMs).unref()
  }
  get(key: string): number {
    const entry = this.hits.get(key)
    return entry && entry.resetAt > Date.now() ? entry.count : 0
  }
  add(key: string): void {
    const now = Date.now()
    const entry = this.hits.get(key)
    if (entry && entry.resetAt > now) entry.count++
    else this.hits.set(key, { count: 1, resetAt: now + this.windowMs })
  }
  private sweep(): void {
    const now = Date.now()
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key)
  }
}
const lockoutPasses = new WindowCounter(LOGIN_WINDOW_MS)

/**
 * Login, per email address, in two layers (failed attempts only, 15-minute window):
 * - 10 per email from the same IP (normal guessing protection);
 * - 20 per email from all IPs together (slows guessing spread over many IPs).
 * When the shared 20 is used up, each network (one IPv4 address or one IPv6 /48) still gets ONE
 * try for that email per window, up to MAX_LOCKOUT_PASSES networks (D-19). So a stranger can no
 * longer lock the owner out for good from a couple of IPs, and guessing stays capped at
 * 20 + 50 per email per 15 minutes. A CAPTCHA would remove the trade-off but is out of scope.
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
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${emailOf(req)}`,
  message: json('Too many attempts. Please wait 15 minutes and try again'),
  // Runs only when the shared bucket is full. The attempt is already counted in it.
  handler: (req, res, next, options) => {
    // Different prefixes, so a crafted "email" can never collide with a network key.
    const email = `email:${emailOf(req)}`
    const network = `net:${emailOf(req)}|${ipKeyGenerator(req.ip ?? '', 48)}`
    if (lockoutPasses.get(network) === 0 && lockoutPasses.get(email) < MAX_LOCKOUT_PASSES) {
      lockoutPasses.add(network)
      lockoutPasses.add(email)
      res.removeHeader('Retry-After')
      next()
      return
    }
    res.status(options.statusCode).send(options.message)
  },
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
