import { env } from './config/env.js'
import { createApp } from './app.js'
import { prisma } from './lib/prisma.js'
import { getDummyHash } from './lib/password.js'
import { purgeExpiredSessions } from './lib/session.js'

const app = createApp()
// Compute the dummy hash now so the first failed login after a restart is not slower
void getDummyHash()

// Bind to the port given by the platform (process.env.PORT) on all interfaces.
const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`FINNOTE API listening on port ${env.PORT} (${env.NODE_ENV})`)
})

const cleanup = () => purgeExpiredSessions().catch((e) => console.error('[sessions] purge failed', e))
void cleanup()
const timer = setInterval(cleanup, 24 * 60 * 60 * 1000)
timer.unref()

// Graceful shutdown: finish open requests, then close the database pool.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`)
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0))
    })
    setTimeout(() => process.exit(1), 10_000).unref()
  })
}
