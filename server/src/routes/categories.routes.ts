import { Router } from 'express'
import * as c from '../controllers/categories.controller.js'

export const categoriesRouter = Router()
categoriesRouter.get('/', c.list)
categoriesRouter.post('/', c.create)
categoriesRouter.delete('/:id', c.remove)
