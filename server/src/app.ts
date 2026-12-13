import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import compression from 'compression'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { env, isProduction } from './config/env.js'
import { corsAllowList } from './middleware/cors.js'
import { csrfProtection } from './middleware/csrf.js'
import { errorHandler } from './middleware/error-handler.js'
import { apiLimiter } from './middleware/rate-limit.js'
import { apiRouter } from './routes/index.js'

const here = path.dirname(fileURLToPath(import.meta.url))

export function createApp() {
  const app = express()

  // The hosting platform's proxies terminate HTTPS; trust their X-Forwarded-* headers.
  // The hop count is a setting (TRUST_PROXY_HOPS, default 1) because only the live site shows it (D-20).
  if (isProduction) app.set('trust proxy', env.TRUST_PROXY_HOPS)
  app.disable('x-powered-by')

  // Security headers: CSP, HSTS, X-Content-Type-Options, frame blocking, referrer policy...
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: isProduction ? [] : null,
        },
      },
    }),
  )
  app.use(compression())

  // API: size-limited JSON bodies, cookies, CORS allow-list, CSRF check, rate limit
  app.use(
    '/api/v1',
    corsAllowList,
    express.json({ limit: '100kb' }),
    express.text({ type: 'text/csv', limit: '1mb' }),
    cookieParser(),
    csrfProtection,
    apiLimiter,
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store') // never cache private financial data
      next()
    },
    apiRouter,
  )

  // Production: serve the built React app from the same origin, with SPA fallback to index.html
  const clientDist = path.resolve(here, '../../client/dist')
  if (isProduction && existsSync(clientDist)) {
    app.use(express.static(clientDist, { index: false, maxAge: '1y', immutable: true }))
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache')
      res.sendFile(path.join(clientDist, 'index.html'))
    })
  }

  app.use(errorHandler)
  return app
}
