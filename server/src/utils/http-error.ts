export interface ErrorDetail {
  path: string
  message: string
}

/** Throw this anywhere in a request to send a clean JSON error with the given status code. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: ErrorDetail[],
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`)
export const conflict = (message: string) => new HttpError(409, 'CONFLICT', message)
export const badRequest = (message: string, details?: ErrorDetail[]) =>
  new HttpError(400, 'BAD_REQUEST', message, details)
