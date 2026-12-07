# Technical decision log

One entry per important decision: what was chosen, what was rejected, and why.
These notes feed report section 6 ("Justification and critical evaluation"). Rewrite them in your own words for the report.

Criteria used: security, correctness of money handling, maintainability, learning curve, cost (free tiers), deployment support, community maturity.

---

## D-01 Backend: Node.js 26 + Express 5 + TypeScript
- **Rejected:** Flask (Python), NestJS.
- **Why:** The brief names Express as the default. Express 5 forwards errors from `async` handlers to the error middleware automatically, so there is less boilerplate. NestJS adds decorators and dependency injection that are hard to justify for an app this size. Flask needs tutor approval and a second language next to the React frontend. TypeScript lets the server and the browser share one set of types and validation rules (`shared/`).
- **Sources:** Express 5 migration guide, https://expressjs.com/en/guide/migrating-5.html

## D-02 Database: PostgreSQL 17 + Prisma 7 ORM (plus parameterized raw SQL for reports)
- **Rejected:** MongoDB (no joins/foreign keys; the brief requires PostgreSQL), raw `pg` queries everywhere (more code, no migrations), Prisma 8 (only a release candidate on 2026-12-07).
- **Why:** Relational data (users → accounts → transactions) needs foreign keys and transactions. Prisma gives typed queries and versioned migrations. Analytics use `$queryRaw` tagged templates: values are sent as bind parameters, never pasted into the SQL text, so SQL injection is not possible.
- **Money:** `NUMERIC(14,2)`, never `float`. Binary floating point cannot store 0.1 exactly.
- **Sources:** PostgreSQL numeric types, https://www.postgresql.org/docs/current/datatype-numeric.html · Prisma raw queries and SQL injection, https://www.prisma.io/docs/orm/prisma-client/using-raw-sql/raw-queries

## D-03 Auth: server-side sessions in an HttpOnly cookie (not JWT)
- **Rejected:** JWT in localStorage (JavaScript can read it, so XSS can steal it; it can't be revoked before it expires), JWT in a cookie (still hard to revoke).
- **Why:** A random 256-bit token sits in an `HttpOnly; Secure; SameSite=Lax` cookie (`__Host-` prefix in production). The database stores only an HMAC-SHA256 of it. Logout and "change password" delete sessions at once. Sessions expire after 7 days (rolling).
- **Passwords:** Argon2id (19 MiB memory, 2 iterations, 1 lane), the OWASP minimum recommendation. Uses `@node-rs/argon2` (prebuilt binary). The `argon2` package was rejected: it compiles C code with node-gyp on install, and npm 12 blocks install scripts by default.
- **Sources:** OWASP Password Storage Cheat Sheet, https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html · OWASP Session Management Cheat Sheet, https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

## D-04 CSRF defence: custom header + Origin check + SameSite=Lax
- **Rejected:** Synchronizer token (extra endpoint and state; adds little on a same-origin app).
- **Why:** Every state-changing request must carry `X-Requested-With: FINNOTE`. A form on another site cannot set custom headers. A cross-site `fetch` with one triggers a CORS preflight, which the server never approves. The `Origin` header is also checked.
- **Sources:** OWASP CSRF Prevention Cheat Sheet ("Employing Custom Request Headers for AJAX/API"), https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html

## D-05 One origin: Express serves the built React app
- **Rejected:** Frontend on Vercel + API on Render (two origins).
- **Why:** Two origins would need `SameSite=None` cookies (third-party cookies are blocked more and more) and a CORS policy. With one origin no CORS headers are needed, and there is one service to deploy.

## D-06 Hosting: Render (to confirm in Phase 6)
- **Rejected:** Vercel for the API (serverless functions, not a long-running Express process), Azure (more setup).
- **Why:** On the brief's list. Builds from GitHub. Free HTTPS. Managed PostgreSQL. **To verify before deploying:** current free-tier limits (sleep after inactivity, database expiry).

## D-07 Registration reveals "email already used" (accepted risk)
- An automatic security review flagged this as user enumeration. Hiding it fully needs an email-verification flow, which is out of scope. Mitigation: the auth rate limit (10 failed attempts per 15 min per IP). Login errors are generic ("Incorrect email or password") and take similar time.

## D-08 Balances are derived, never stored
- Balance = opening + income − expenses + transfers in − transfers out, computed in SQL. Editing or deleting a record can never leave a stale balance. Cost: one aggregate query per account list. That is fine at this scale, and indexes cover `account_id`.

## D-09 Transfers: row locks inside a DB transaction
- Both account rows are locked with `SELECT … FOR UPDATE`, always in id order to avoid deadlocks. Then the funds check runs. Two transfers sent at the same moment cannot both spend the same money.

## D-10 Recurring transactions are posted by the user ("Post due items")
- There is no background scheduler on the free tier, so the app does not claim automatic processing. A unique key `(recurring_id, transaction_date)` means running it twice never creates duplicates.

## D-11 Tooling versions pinned
- TypeScript 6.0 (typescript-eslint 8.74 does not support TS 7 yet). Prisma 7.10 (stable). Node 26.
