import { Router } from 'express'
import * as c from '../controllers/recurring.controller.js'

export const recurringRouter = Router()
recurringRouter.get('/', c.list)
recurringRouter.post('/', c.create)
recurringRouter.post('/run', c.run)
recurringRouter.patch('/:id', c.update)
recurringRouter.delete('/:id', c.remove)
