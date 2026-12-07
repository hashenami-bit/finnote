import { Router } from 'express'
import * as c from '../controllers/goals.controller.js'

export const goalsRouter = Router()
goalsRouter.get('/', c.list)
goalsRouter.post('/', c.create)
goalsRouter.get('/:id', c.get)
goalsRouter.patch('/:id', c.update)
goalsRouter.delete('/:id', c.remove)
goalsRouter.post('/:id/contributions', c.addContribution)
goalsRouter.delete('/:id/contributions/:contributionId', c.removeContribution)
