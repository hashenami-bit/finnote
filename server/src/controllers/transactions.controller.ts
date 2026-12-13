import type { Request, Response } from 'express'
import { createTransactionSchema, listTransactionsQuerySchema, updateTransactionSchema } from '@finnote/shared'
import { todayIso } from '../lib/dates.js'
import { currentUser } from '../middleware/auth.js'
import * as csv from '../services/transactions-csv.service.js'
import * as service from '../services/transactions.service.js'
import { idParam } from '../utils/params.js'
import { parse, parsePatch } from '../utils/validate.js'

export async function list(req: Request, res: Response) {
  const query = parse(listTransactionsQuerySchema, req.query)
  res.json(await service.listTransactions(currentUser(req).id, query))
}

export async function get(req: Request, res: Response) {
  res.json(await service.getTransaction(currentUser(req).id, idParam(req)))
}

export async function create(req: Request, res: Response) {
  const input = parse(createTransactionSchema, req.body)
  res.status(201).json(await service.createTransaction(currentUser(req).id, input))
}

export async function update(req: Request, res: Response) {
  const input = parsePatch(updateTransactionSchema, req.body)
  res.json(await service.updateTransaction(currentUser(req).id, idParam(req), input))
}

export async function remove(req: Request, res: Response) {
  await service.deleteTransaction(currentUser(req).id, idParam(req))
  res.status(204).end()
}

/** Same filters as the list, but no pagination: everything that matches is downloaded. */
export async function exportCsv(req: Request, res: Response) {
  const filters = parse(listTransactionsQuerySchema, req.query)
  const userId = currentUser(req).id
  const body = await csv.withExportSlot(userId, () => csv.exportTransactionsCsv(userId, filters))
  res.set('Content-Type', 'text/csv; charset=utf-8')
  res.set('Content-Disposition', `attachment; filename="finnote-transactions-${todayIso()}.csv"`)
  res.send(body)
}

export async function importCsv(req: Request, res: Response) {
  res.json(await csv.importTransactionsCsv(currentUser(req).id, req.body))
}
