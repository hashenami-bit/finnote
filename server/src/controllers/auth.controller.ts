import type { Request, Response } from 'express'
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import { SESSION_COOKIE, clearSessionCookie, createSession, hashToken, setSessionCookie } from '../lib/session.js'
import { prisma } from '../lib/prisma.js'
import * as authService from '../services/auth.service.js'
import { toUserDto } from '../services/serializers.js'
import { parse } from '../utils/validate.js'

export async function register(req: Request, res: Response) {
  const input = parse(registerSchema, req.body)
  const user = await authService.register(input)
  const { token, expiresAt } = await createSession(user.id)
  setSessionCookie(res, token, expiresAt)
  res.status(201).json({ user: toUserDto(user) })
}

export async function login(req: Request, res: Response) {
  const input = parse(loginSchema, req.body)
  const user = await authService.login(input)
  const { token, expiresAt } = await createSession(user.id)
  setSessionCookie(res, token, expiresAt)
  res.json({ user: toUserDto(user) })
}

export async function logout(req: Request, res: Response) {
  const token: unknown = req.cookies?.[SESSION_COOKIE]
  if (typeof token === 'string') {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
  }
  clearSessionCookie(res)
  res.status(204).end()
}

export async function me(req: Request, res: Response) {
  res.json({ user: toUserDto(currentUser(req)) })
}

export async function updateProfile(req: Request, res: Response) {
  const input = parse(updateProfileSchema, req.body)
  const user = await authService.updateProfile(currentUser(req).id, req.sessionId!, input)
  res.json({ user: toUserDto(user) })
}

export async function changePassword(req: Request, res: Response) {
  const input = parse(changePasswordSchema, req.body)
  await authService.changePassword(currentUser(req).id, req.sessionId!, input)
  res.status(204).end()
}
