import type { Request, Response } from 'express'
import { createTransferSchema, listTransfersQuerySchema } from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/transfers.service.js'
import { idParam } from '../utils/params.js'
import { parse } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  const query = parse(listTransfersQuerySchema, req.query)
  res.json(await service.listTransfers(currentUser(req).id, query))
}

export async function create(req: Request, res: Response) {
  const input = parse(createTransferSchema, req.body)
  res.status(201).json(await service.createTransfer(currentUser(req).id, input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteTransfer(currentUser(req).id, idParam(req))
  res.status(204).end()
}
