import type { Request, Response } from 'express'
import { analyticsQuerySchema, categoryAnalyticsTypeSchema, trendsQuerySchema } from '@finnote/shared'
import { z } from 'zod'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/analytics.service.js'
import { parse } from '../utils/validate.js'

export async function overview(req: Request, res: Response) {
  res.json(await service.overview(currentUser(req).id, parse(analyticsQuerySchema, req.query)))
}

export async function incomeExpenses(req: Request, res: Response) {
  res.json(await service.incomeExpenses(currentUser(req).id, parse(analyticsQuerySchema, req.query)))
}

export async function categories(req: Request, res: Response) {
  const range = parse(analyticsQuerySchema, req.query)
  const { type } = parse(z.object({ type: categoryAnalyticsTypeSchema }), req.query)
  res.json(await service.categoryTotals(currentUser(req).id, range, type))
}

export async function trends(req: Request, res: Response) {
  const { months } = parse(trendsQuerySchema, req.query)
  res.json(await service.trends(currentUser(req).id, months))
}

export async function accounts(req: Request, res: Response) {
  res.json(await service.accountActivity(currentUser(req).id, parse(analyticsQuerySchema, req.query)))
}
