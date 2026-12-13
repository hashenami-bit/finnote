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

## D-12 Overdraft rule: expenses may overdraw, transfers may not
- Real life: a card payment or cash spend can push an account below zero (an overdraft or credit), and the user still needs to record it truthfully. So expense transactions are accepted even if the balance goes negative. The UI then shows "Overdrawn" as text, not colour alone.
- A **transfer** is the user's own decision to move existing money, so it is blocked (422 `INSUFFICIENT_FUNDS`) when the source does not have enough.
- Rejected: blocking expenses too. Users would then have to invent fake income to record a real payment, and the data would become untrue.

## D-13 Time zone: server runs on `TZ=Asia/Tashkent`
- Recurring due dates and "current month" use the server's "today". Hosts run on UTC (5 hours behind Tashkent), so between 00:00 and 05:00 local time the server would think it is still yesterday. Setting `TZ` in `render.yaml` fixes this for the target users. A multi-time-zone version would store a time zone per user.

## D-14 CSV duplicates
- Only rows that already exist in the database count as duplicates. Identical rows inside one file are real repeated purchases (two bus rides on one day) and are imported.

## D-15 Goal status
- A status the user sets is always kept. Automatic changes happen only when money changes it (a contribution reaches the target, or a removed contribution drops it below the target) or when the target amount is changed.

## D-16 Resuming a paused recurring rule skips missed dates
- Pausing means "skip these months". On resume, the next date moves to the first due date on or after today, so the app never posts months of back payments without asking.

## D-17 Abuse limits (after the security audit)
- 5 sign-ups per hour per IP. Failed logins: 10 per email per IP, plus 20 per email in total. Trade-off: a lower total stops guessing spread over many IPs, but lets a stranger block a known email for up to 15 minutes (and refill the block every window; see D-19). Two automated reviews pulled in opposite directions here; 20 is the middle ground. A CAPTCHA or progressive delays would remove the trade-off but are out of scope. 50 accounts and 50 recurring rules per user, checked under a per-user database lock so parallel requests cannot pass the limit. Analytics ranges of 10 years or less. CSV parsing stops after 1,101 lines. Sessions end 30 days after login, and the token is replaced after a password or email change.

## D-18 Brand colours: black, white and red
- Taken from the student's earlier FINNOTE AI site (Wix, 2024) and approved in a Claude Design canvas (copy in `docs/design/claude-design-canvas/`).
- Red (`--accent`) marks the brand (logo, active menu item, links, focus ring, the main sign-up button) and money going out (expense bars, over-budget). Everyday buttons are black (`primary`), the red button is `brand`.
- Income is shown in black with a "+" sign, never red. Progress that is on track is black; red only means over the limit. Colour is never the only clue (signs, words, icons and hatching stay).
- The sidebar, the landing hero and the Insights strip are always black: they carry the `dark` class, which switches the colour tokens inside them.
- Insights are simple rules on numbers the dashboard already loads (savings rate, biggest category, fullest budget). Not AI, so the app does not claim to be "AI-powered".

## D-19 Per-user transaction limit and softer login lockout (after the Claude Security scan, 2026-12-13)
- At most 10,000 transactions per user (`MAX_TRANSACTIONS`). Checked under a per-user database lock in all three places that add transactions: single create, CSV import (a file that does not fit is refused whole) and recurring run (posts what fits, leaves the rest due; a run with nothing due still answers 200). Reason: one free account could fill the shared Neon database in minutes.
- New records of any kind (transactions, transfers, accounts, categories, budgets, goals, contributions) are refused (503 `STORAGE_FULL`) once all tables together hold `DB_ROW_LIMIT` live rows (default 300,000, about 1 KB each, well under Neon's 512 MB), so many accounts together cannot fill the database. A row count is used, not the file size, because Postgres does not shrink the file when rows are deleted: deleting abuse accounts frees room at once. Reads, logins, edits, deletes and recurring runs with nothing due keep working. Recovery after abuse: delete the abusers' users (everything they own cascades), optionally `VACUUM FULL` to give the disk space back.
- A goal can have at most 1,000 contributions, because the goal page lists all of them.
- Every other user-written table has a per-user cap too, checked under a per-user lock (`assertUserCap`): 10,000 transfers, 200 categories, 100 goals, 1,000 budgets (plus the D-17 caps). So one user alone cannot use up `DB_ROW_LIMIT` and block everyone; that would take many accounts, which the sign-up limit slows down.
- Accepted: someone with several accounts and networks could keep the 4 export slots busy, so others get 429 on export only.
- CSV export: at most 10,000 rows per file (422 `EXPORT_TOO_LARGE`, narrow the filters), one export per user at a time and 4 in total (429). The import duplicate check reads only the file's exact dates. Reason: a huge export could run the single server out of memory.
- Login: when the shared 20-per-email bucket is full, each network (one IPv4 address or one IPv6 /48) still gets one try per 15 minutes, up to 50 networks per email. A stranger now needs 50 networks every 15 minutes to keep an owner locked out. Cost: guessing spread over many networks gets up to 20 + 50 tries per email per window instead of 20. Someone on the owner's own network (same NAT) can still block that one network. A CAPTCHA would remove the trade-off but is out of scope.
- Rejected: a 20-per-day per-IP limit on import and recurring run (it also blocked normal use, e.g. a whole campus behind one IP); streaming the export in batches (each batch rescanned the user's rows, so the database work grew with the square of the row count); a "trusted browser" cookie (new devices were still locked out, and the tokens survived a password change).

## D-20 Proxy hop count is a setting
- `TRUST_PROXY_HOPS` (default 1) sets Express `trust proxy` in production. If Render puts more than one proxy in front of the app, every visitor would share the proxy's IP in the rate limits. Too high a value lets visitors fake their IP. The repository cannot show the right number, so it is measured on the live site: set `LOG_CLIENT_IP=1`, open `/api/v1/health` from a known IP, read the `[client-ip]` log line, set the hop count, then set `LOG_CLIENT_IP=0` again.
