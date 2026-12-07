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
