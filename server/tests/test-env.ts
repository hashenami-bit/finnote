import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from 'dotenv'

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Loads server/.env and points DATABASE_URL at the TEST database. Returns the test URL. */
export function loadTestEnv(): string {
  config({ path: path.join(serverDir, '.env'), quiet: true })
  const testUrl = process.env.TEST_DATABASE_URL
  if (!testUrl) throw new Error('TEST_DATABASE_URL is missing in server/.env')
  // Safety: never run the (data-wiping) tests against the development database.
  if (testUrl === process.env.DATABASE_URL && !/test/i.test(new URL(testUrl).pathname)) {
    throw new Error('TEST_DATABASE_URL must be a different database from DATABASE_URL')
  }
  if (!/test/i.test(new URL(testUrl).pathname)) throw new Error('TEST_DATABASE_URL database name must contain "test"')
  process.env.DATABASE_URL = testUrl
  process.env.NODE_ENV = 'test'
  return testUrl
}

export { serverDir }
