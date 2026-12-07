import { Router } from 'express'
import * as c from '../controllers/transfers.controller.js'

export const transfersRouter = Router()
transfersRouter.get('/', c.list)
transfersRouter.post('/', c.create)
transfersRouter.delete('/:id', c.remove)
