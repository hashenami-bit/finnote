import { z } from 'zod'

/** All configuration comes from environment variables and is checked once at start-up. */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ message: 'DATABASE_URL must be a postgresql:// URL' }),
  SESSION_SECRET: z.string().min(32, { message: 'SESSION_SECRET must be at least 32 characters' }),
  /** Comma-separated extra browser origins allowed to call the API (dev only). Empty = same origin only. */
  CLIENT_ORIGIN: z.string().optional().default(''),
  /** Session lifetime in days (rolling). */
  SESSION_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  /**
   * How many proxies sit in front of the app in production (D-20). Express takes the visitor's IP
   * from X-Forwarded-For this many hops from the right. Too low: many visitors share one IP in the
   * rate limits. Too high: visitors can fake their IP. Measure it with LOG_CLIENT_IP first.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** "1" = log req.ip and X-Forwarded-For on GET /api/v1/health (to measure TRUST_PROXY_HOPS). Turn off after. */
  LOG_CLIENT_IP: z.enum(['0', '1']).default('0'),
  /**
   * New records are refused once all tables together hold this many live rows (D-19). 0 = no check.
   * About 1 KB per row with indexes, so 300,000 rows stays well under Neon free's 512 MB.
   * A row count (not the file size) frees room as soon as abuse accounts are deleted.
   */
  DB_ROW_LIMIT: z.coerce.number().int().min(0).default(300_000),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment configuration:')
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  process.exit(1)
}

export const env = parsed.data
export const isProduction = env.NODE_ENV === 'production'
export const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean)
