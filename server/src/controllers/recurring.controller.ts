import type { Request, Response } from 'express'
import { createRecurringSchema, updateRecurringSchema } from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/recurring.service.js'
import { idParam } from '../utils/params.js'
import { parse, parsePatch } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  res.json(await service.listRecurring(currentUser(req).id))
}

export async function create(req: Request, res: Response) {
  const input = parse(createRecurringSchema, req.body)
  res.status(201).json(await service.createRecurring(currentUser(req).id, input))
}

export async function update(req: Request, res: Response) {
  const input = parsePatch(updateRecurringSchema, req.body)
  res.json(await service.updateRecurring(currentUser(req).id, idParam(req), input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteRecurring(currentUser(req).id, idParam(req))
  res.status(204).end()
}

export async function run(req: Request, res: Response) {
  res.json(await service.runRecurring(currentUser(req).id))
}
