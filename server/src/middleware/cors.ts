import type { NextFunction, Request, Response } from 'express'
import { allowedOrigins } from '../config/env.js'

/**
 * Explicit CORS allow-list. In production the React app is served by this same server
 * (same origin), so the list is empty and no CORS headers are sent: browsers then block
 * other websites from reading API responses. In development CLIENT_ORIGIN may list the
 * Vite dev server for direct calls (normally Vite's proxy makes it same-origin anyway).
 */
export function corsAllowList(req: Request, res: Response, next: NextFunction) {
  const origin = req.get('origin')
  if (origin && allowedOrigins.includes(origin)) {
    res.vary('Origin')
    res.set('Access-Control-Allow-Origin', origin)
    res.set('Access-Control-Allow-Credentials', 'true')
    res.set('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE')
    res.set('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With')
    res.set('Access-Control-Max-Age', '600')
    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }
  }
  next()
}
