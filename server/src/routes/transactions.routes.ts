import { Router } from 'express'
import * as c from '../controllers/transactions.controller.js'

export const transactionsRouter = Router()
transactionsRouter.get('/', c.list)
transactionsRouter.post('/', c.create)
// "export" and "import" must be declared before "/:id", or they would be read as an id.
transactionsRouter.get('/export', c.exportCsv)
transactionsRouter.post('/import', c.importCsv)
transactionsRouter.get('/:id', c.get)
transactionsRouter.patch('/:id', c.update)
transactionsRouter.delete('/:id', c.remove)
