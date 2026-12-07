// One small fetch wrapper used by every service module.
const BASE = '/api/v1'

export interface FieldError {
  path: string
  message: string
}

/** Error thrown for every failed request. `details` maps server validation errors to form fields. */
export class ApiError extends Error {
  status: number
  code: string
  details: FieldError[]
  constructor(status: number, code: string, message: string, details: FieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// Called on 401 so the app can clear the user and go to /login
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Send this text as the raw body instead of JSON (CSV import). */
  rawBody?: string
  contentType?: string
}

// 401 on these paths is a normal answer (wrong password, not logged in yet), not an expired session
const QUIET_401 = ['/auth/login', '/auth/register', '/auth/me']

export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const method = opts.method ?? 'GET'
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') headers['X-Requested-With'] = 'FINNOTE' // CSRF defence required by the server
  let body: string | undefined
  if (opts.rawBody !== undefined) {
    body = opts.rawBody
    headers['Content-Type'] = opts.contentType ?? 'text/plain'
  } else if (opts.body !== undefined) {
    body = JSON.stringify(opts.body)
    headers['Content-Type'] = 'application/json'
  }

  let res: Response
  try {
    res = await fetch(BASE + path, { method, headers, body, credentials: 'same-origin' })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check your connection and try again.')
  }

  if (res.status === 204) return undefined as T

  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    // body was empty or not JSON
  }

  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: FieldError[] } } | null)?.error
    if (res.status === 401 && !QUIET_401.includes(path)) onUnauthorized?.()
    let message = err?.message
    if (!message) {
      message =
        res.status === 429
          ? 'Too many attempts. Please wait a few minutes and try again.'
          : res.status === 404
            ? 'This feature is not available on the server yet.'
            : 'Something went wrong. Please try again.'
    }
    throw new ApiError(res.status, err?.code ?? 'ERROR', message, err?.details ?? [])
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
}

/** Build "?a=1&b=2", skipping empty values. */
export function toQuery(params: Record<string, string | number | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** Lists may come back as a bare array or as { data: [...] }. Accept both. */
export function asList<T>(r: T[] | { data: T[] }): T[] {
  return Array.isArray(r) ? r : (r?.data ?? [])
}

/** User-friendly message for any thrown value. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}
