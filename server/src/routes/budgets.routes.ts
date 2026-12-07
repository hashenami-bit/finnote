import { Router } from 'express'
import * as c from '../controllers/budgets.controller.js'

export const budgetsRouter = Router()
budgetsRouter.get('/', c.list)
budgetsRouter.post('/', c.create)
budgetsRouter.patch('/:id', c.update)
budgetsRouter.delete('/:id', c.remove)
