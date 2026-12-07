import type { Request, Response } from 'express'
import { createAccountSchema, updateAccountSchema } from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import * as service from '../services/accounts.service.js'
import { idParam } from '../utils/params.js'
import { parse } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  res.json(await service.listAccounts(currentUser(req).id))
}

export async function get(req: Request, res: Response) {
  res.json(await service.getAccount(currentUser(req).id, idParam(req)))
}

export async function create(req: Request, res: Response) {
  const input = parse(createAccountSchema, req.body)
  res.status(201).json(await service.createAccount(currentUser(req).id, input))
}

export async function update(req: Request, res: Response) {
  const input = parse(updateAccountSchema, req.body)
  res.json(await service.updateAccount(currentUser(req).id, idParam(req), input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteAccount(currentUser(req).id, idParam(req))
  res.status(204).end()
}
