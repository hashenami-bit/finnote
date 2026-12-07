import { hash, verify } from '@node-rs/argon2'

/**
 * Argon2id (the library default) with OWASP-recommended cost settings:
 * 19 MiB memory, 2 iterations, 1 lane. The salt is random and stored inside the hash string.
 */
const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }

export function hashPassword(password: string): Promise<string> {
  return hash(password, options)
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password)
  } catch {
    return false
  }
}

/** Used when the email does not exist, so a failed login takes the same time either way. */
let dummyHash: Promise<string> | undefined
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('dummy-password-for-timing-1')
  return dummyHash
}
