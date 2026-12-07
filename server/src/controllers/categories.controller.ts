import type { Request, Response } from 'express'
import { createCategorySchema, transactionTypeSchema } from '@finnote/shared'
import { z } from 'zod'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/categories.service.js'
import { idParam } from '../utils/params.js'
import { parse } from '../utils/validate.js'

const listQuery = z.object({ type: transactionTypeSchema.optional() })

export async function list(req: Request, res: Response) {
  const { type } = parse(listQuery, req.query)
  res.json(await service.listCategories(currentUser(req).id, type))
}

export async function create(req: Request, res: Response) {
  const input = parse(createCategorySchema, req.body)
  res.status(201).json(await service.createCategory(currentUser(req).id, input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteCategory(currentUser(req).id, idParam(req))
  res.status(204).end()
}
