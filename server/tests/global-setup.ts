import { execSync } from 'node:child_process'
import { loadTestEnv, serverDir } from './test-env.js'

/** Once before all tests: create/upgrade the test database tables and add the built-in categories. */
export default function setup() {
  loadTestEnv()
  const run = (cmd: string) => execSync(cmd, { cwd: serverDir, env: process.env, stdio: 'pipe' })
  run('npx prisma migrate deploy')
  run('npx tsx prisma/seed.ts') // seed uses DATABASE_URL = the test database
}
