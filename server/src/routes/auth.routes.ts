import { Router } from 'express'
import * as auth from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { authLimiter, loginEmailLimiter, registerLimiter } from '../middleware/rate-limit.js'

export const authRouter = Router()

authRouter.post('/register', registerLimiter, auth.register)
authRouter.post('/login', authLimiter, loginEmailLimiter, auth.login)
authRouter.post('/logout', auth.logout)
authRouter.get('/me', requireAuth, auth.me)
authRouter.patch('/profile', requireAuth, authLimiter, auth.updateProfile)
authRouter.post('/change-password', requireAuth, authLimiter, auth.changePassword)
