import type { Request, Response } from 'express'
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@finnote/shared'
import { currentUser } from '../middleware/auth.js'
import {
  SESSION_COOKIE,
  clearSessionCookie,
  createSession,
  hashToken,
  rotateSessions,
  setSessionCookie,
} from '../lib/session.js'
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
  const before = currentUser(req)
  const user = await authService.updateProfile(before.id, req.sessionId!, input)
  if (user.email !== before.email) {
    // New email = new session token, so an old (possibly stolen) cookie stops working
    const { token, expiresAt } = await rotateSessions(user.id)
    setSessionCookie(res, token, expiresAt)
  }
  res.json({ user: toUserDto(user) })
}

export async function changePassword(req: Request, res: Response) {
  const input = parse(changePasswordSchema, req.body)
  const userId = currentUser(req).id
  await authService.changePassword(userId, req.sessionId!, input)
  // Every session (including this one) is replaced by a fresh one
  const { token, expiresAt } = await rotateSessions(userId)
  setSessionCookie(res, token, expiresAt)
  res.status(204).end()
}
