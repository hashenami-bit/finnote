import { rateLimit } from 'express-rate-limit'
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

/** Whole API: 600 requests per 15 minutes per IP. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: json('Too many requests. Please slow down'),
  skip,
})
