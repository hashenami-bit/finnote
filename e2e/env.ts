import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'server')

/**
 * Reads server/.env (without changing process.env) and returns the TEST database URL.
 * Same safety rule as the API tests: the database name must contain "test",
 * so the E2E run can never write to the development database.
 */
export function loadE2eEnv() {
  const file = path.join(serverDir, '.env')
  const vars = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? vars.TEST_DATABASE_URL
  const sessionSecret = process.env.SESSION_SECRET ?? vars.SESSION_SECRET
  if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL is missing in server/.env')
  if (!sessionSecret) throw new Error('SESSION_SECRET is missing in server/.env')
  if (!/test/i.test(new URL(testDatabaseUrl).pathname)) {
    throw new Error('TEST_DATABASE_URL database name must contain "test"')
  }
  return { testDatabaseUrl, sessionSecret }
}
