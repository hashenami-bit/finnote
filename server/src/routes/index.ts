import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../utils/http-error.js'
import { authRouter } from './auth.routes.js'

export const apiRouter = Router()

/** Health check used by the hosting platform and for the demo. Also checks the database. */
apiRouter.get('/health', async (_req, res) => {
  const started = Date.now()
  await prisma.$queryRaw`SELECT 1`
  res.json({ status: 'ok', database: 'ok', dbLatencyMs: Date.now() - started, time: new Date().toISOString() })
})

apiRouter.use('/auth', authRouter)

// Every router below this line requires a logged-in user.
apiRouter.use(requireAuth)
// RESOURCE_ROUTERS (added in Phase 2)

apiRouter.use((req) => {
  throw new HttpError(404, 'NOT_FOUND', `No API endpoint ${req.method} ${req.baseUrl}${req.path}`)
})
