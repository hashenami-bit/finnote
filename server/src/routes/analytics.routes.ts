import { Router } from 'express'
import * as c from '../controllers/analytics.controller.js'

export const analyticsRouter = Router()
analyticsRouter.get('/overview', c.overview)
analyticsRouter.get('/income-expenses', c.incomeExpenses)
analyticsRouter.get('/categories', c.categories)
analyticsRouter.get('/trends', c.trends)
analyticsRouter.get('/accounts', c.accounts)
