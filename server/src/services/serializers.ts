import type { User } from '../generated/prisma/client.js'
import type { User as UserDto } from '@finnote/shared'

/** Never send password hashes or other internal columns to the browser. */
export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    theme: user.theme,
    createdAt: user.createdAt.toISOString(),
  }
}
