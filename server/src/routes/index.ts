import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.js'
import { HttpError } from '../utils/http-error.js'
import { accountsRouter } from './accounts.routes.js'
import { analyticsRouter } from './analytics.routes.js'
import { authRouter } from './auth.routes.js'
import { budgetsRouter } from './budgets.routes.js'
import { categoriesRouter } from './categories.routes.js'
import { goalsRouter } from './goals.routes.js'
import { recurringRouter } from './recurring.routes.js'
import { transactionsRouter } from './transactions.routes.js'
import { transfersRouter } from './transfers.routes.js'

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
apiRouter.use('/categories', categoriesRouter)
apiRouter.use('/accounts', accountsRouter)
apiRouter.use('/transactions', transactionsRouter)
apiRouter.use('/transfers', transfersRouter)
apiRouter.use('/goals', goalsRouter)
apiRouter.use('/budgets', budgetsRouter)
apiRouter.use('/recurring-transactions', recurringRouter)
apiRouter.use('/analytics', analyticsRouter)

apiRouter.use((req) => {
  throw new HttpError(404, 'NOT_FOUND', `No API endpoint ${req.method} ${req.baseUrl}${req.path}`)
})
