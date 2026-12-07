import type { Request, Response } from 'express'
import { createBudgetSchema, listBudgetsQuerySchema, updateBudgetSchema } from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/budgets.service.js'
import { idParam } from '../utils/params.js'
import { parse } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  const { month } = parse(listBudgetsQuerySchema, req.query)
  res.json(await service.listBudgets(currentUser(req).id, month))
}

export async function create(req: Request, res: Response) {
  const input = parse(createBudgetSchema, req.body)
  res.status(201).json(await service.createBudget(currentUser(req).id, input))
}

export async function update(req: Request, res: Response) {
  const { limitAmount } = parse(updateBudgetSchema, req.body)
  res.json(await service.updateBudget(currentUser(req).id, idParam(req), limitAmount))
}

export async function remove(req: Request, res: Response) {
  await service.deleteBudget(currentUser(req).id, idParam(req))
  res.status(204).end()
}
