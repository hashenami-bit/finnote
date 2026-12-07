import type { z } from 'zod'
import type {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@finnote/shared'
import { prisma } from '../lib/prisma.js'
import { getDummyHash, hashPassword, verifyPassword } from '../lib/password.js'
import { HttpError, conflict } from '../utils/http-error.js'

type Out<S extends z.ZodType> = z.output<S>

const INVALID_LOGIN = new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password')

/**
 * Note: registration says when an email is already used. Hiding this fully would need an
 * email-verification flow (out of scope); the auth rate limit slows enumeration instead.
 */
export async function register(input: Out<typeof registerSchema>) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } })
  if (existing) throw conflict('An account with this email already exists')
  const passwordHash = await hashPassword(input.password)
  return prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash },
  })
}

/** Same error and similar timing whether the email is unknown or the password is wrong. */
export async function login(input: Out<typeof loginSchema>) {
  const user = await prisma.user.findUnique({ where: { email: input.email } })
  if (!user) {
    await verifyPassword(await getDummyHash(), input.password)
    throw INVALID_LOGIN
  }
  const ok = await verifyPassword(user.passwordHash, input.password)
  if (!ok) throw INVALID_LOGIN
  return user
}

/** Changing the email needs the current password, and signs out the user's other sessions. */
export async function updateProfile(
  userId: string,
  currentSessionId: string,
  input: Out<typeof updateProfileSchema>,
) {
  const { currentPassword, ...data } = input
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const emailChanges = data.email !== undefined && data.email !== user.email
  if (emailChanges) {
    const ok = currentPassword ? await verifyPassword(user.passwordHash, currentPassword) : false
    if (!ok) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Current password is incorrect', [
        { path: 'currentPassword', message: 'Current password is incorrect' },
      ])
    }
    const taken = await prisma.user.findFirst({
      where: { email: input.email, NOT: { id: userId } },
      select: { id: true },
    })
    if (taken) throw conflict('An account with this email already exists')
    const [updated] = await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data }),
      prisma.session.deleteMany({ where: { userId, NOT: { id: currentSessionId } } }),
    ])
    return updated
  }
  return prisma.user.update({ where: { id: userId }, data })
}

/** On success every other session of this user is logged out. */
export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: Out<typeof changePasswordSchema>,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const ok = await verifyPassword(user.passwordHash, input.currentPassword)
  if (!ok) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Current password is incorrect', [
      { path: 'currentPassword', message: 'Current password is incorrect' },
    ])
  }
  const passwordHash = await hashPassword(input.newPassword)
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({ where: { userId, NOT: { id: currentSessionId } } }),
  ])
}
