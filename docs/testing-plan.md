# Testing plan and results

Rule: a test is marked **Pass** only if it was actually run. The date and evidence are given for each.
Status keys: **Pass** · **Fail** · **Not run yet**

## 1. Strategy
| Level | Tool | What it covers |
|---|---|---|
| API integration tests | Vitest + Supertest against a real PostgreSQL test database (`finnote_test`) | Every endpoint: auth, ownership, validation, money integrity, CSV, analytics |
| Static checks | TypeScript (strict), ESLint | Whole repo |
| Manual functional tests | Browser (production build on `localhost:3100`, later the live URL) | User flows, UI states, responsive layout |
| Security checks | Automated tests + manual header checks + code review agents | CSRF, IDOR, rate limits, headers, sessions |
| End-to-end (planned) | Playwright | Register → account → transaction → transfer → goal |

The test database is migrated and seeded before the run. User data is wiped between test files. The tests refuse to run if the database name does not contain "test".

## 2. Automated API tests: 98 passed, 0 failed (2026-12-07)
Evidence: [test-evidence/2026-12-07-api-tests.txt](test-evidence/2026-12-07-api-tests.txt) (full verbose output). Re-run with `npm test`.

| File | Tests | Main cases |
|---|---|---|
| auth | 11 | register, duplicate email 409, weak password 400, same 401 message for wrong password and unknown email, logout kills the session on the server, change password, CSRF header missing → 403, foreign Origin → 403, 401 on every protected route, expired session → 401 |
| ownership | 8 | User B gets 404 for A's accounts, transactions, goals, contributions, transfers, recurring rules and categories, and cannot use A's account ids |
| transactions | 26 | 0 / negative / 3-decimal / too large amounts → 400, bad dates, category of the wrong type, malformed JSON, balances after create/edit/delete/move, 0.1 + 0.2 = 0.30 exactly, filters/search/sort/pagination, delete account with activity → 409, built-in categories read-only |
| transfers | 10 | atomic balances, same account → 400, insufficient funds → 422 with nothing changed, **concurrent transfers cannot overdraw**, opposite transfers do not deadlock, delete restores balances, excluded from income/expense |
| goals | 9 | exact contribution sums, auto-complete at target, back to ACTIVE when a contribution is removed, archived → 422, concurrent contributions |
| budgets | 4 | spent counts only that category and month, over-budget values, duplicates 409, income category 400 |
| recurring | 7 | run creates missing items once (**idempotent**), end date, inactive rules, month-end does not drift (Jan 31 → Feb 28 → Mar 31), 100-item cap |
| csv | 11 | formula-injection guard, RFC 4180 parsing, import report (accepted/rejected/duplicates), re-import creates no duplicates, header/size/row limits, never matches another user's account names |
| analytics | 12 | exact overview numbers on a known dataset, savings rate, day vs month buckets (62/63-day boundary), category %, trends zero-filled, account activity, per-user isolation |

## 3. Manual tests
| # | Test | Steps | Expected | Result | Date / evidence |
|---|---|---|---|---|---|
| M1 | Production build serves the app | `npm run build`; `NODE_ENV=production PORT=3100 node server/dist/index.js`; open `/` and `/dashboard` | Landing page loads; deep link returns `index.html` (200) | Pass | 2026-12-07, local |
| M2 | CSP does not break the app | Load the production build with Helmet CSP `script-src 'self'` | No CSP errors; theme script loads from `/theme-init.js` | Pass (found and fixed: the inline theme script was blocked) | 2026-12-07 |
| M3 | Health check | `GET /api/v1/health` | `{"status":"ok","database":"ok"}` | Pass | 2026-12-07 |
| M4 | Register → dashboard | Register a new user in the browser | Redirect to the dashboard, welcome toast, empty state "Add your first account" | Pass | 2026-12-07 |
| M5 | Dashboard numbers match a hand calculation | Sample data: opening 2 500 000; 3 months × (6 000 000 income − 3 260 000.50 expenses); 1 000 000 transfer | Total 10 719 998.50; Dec income 6 000 000; Dec expenses 3 260 000.50 (transfer **not** counted); net 2 739 999.50; savings rate 45.7 % | Pass (UI and API both show these values) | 2026-12-07 |
| M6 | Over-budget is shown without colour alone | Budget 800 000 for Food; spend 850 000.50 | Text "Over budget by 50 000.50" + icon | Pass (found and fixed: the category name was cut off in the narrow card) | 2026-12-07 |
| M7 | Mobile layout 375 px | Transactions and Analytics pages at 375 × 812 | No horizontal scroll; cards instead of a table; drawer menu | Pass | 2026-12-07 |
| M8 | Charts have table alternatives | Click "Show table" on each chart | Data table with the same values | Pass (by the frontend agent; to re-check on the live URL) | 2026-12-07 |
| M9 | Security headers | `curl -I /api/v1/health` | CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, RateLimit headers | Pass | 2026-12-07 |
| M10 | Live deployment: HTTPS, cookie `Secure` + `__Host-` prefix | DevTools → Application → Cookies on the live URL | Cookie is `__Host-finnote_session; Secure; HttpOnly; SameSite=Lax` | Not run yet | after Phase 6 |
| M11 | Live traffic screenshots (report §2) | DevTools Network: `POST /auth/login` (200 and 401), `POST /transactions` (201 and 400) | Method, URL, headers, body and status visible | Not run yet | after Phase 6 |
| M12 | Keyboard-only walk-through | Tab through login, add a transaction, close the dialog with Esc | Visible focus everywhere; dialog traps focus and returns it | Not run yet | |
| M13 | Screen reader spot check (VoiceOver) | Dashboard KPI cards and one chart | Values are read; chart has a text/table alternative | Not run yet | |
| M14 | CSV import of a real file | Import the exported CSV after editing a few rows | Report shows imported / rejected / duplicates | Not run yet in the UI (covered by API tests) | |

## 4. Defects found and fixed
| Date | Defect | How found | Fix |
|---|---|---|---|
| 2026-12-07 | Inline theme script blocked by the production CSP | Manual test M2 | Moved it to `client/public/theme-init.js` |
| 2026-12-07 | Budget category name cut to "F…" in the dashboard card | Manual test M6 | Layout wraps instead of truncating |
| 2026-12-07 | Transfer form kept an old server error after a new validation error | Frontend agent self-review | Clear the server error on an invalid submit |
| 2026-12-07 | A PATCH without `description` would have erased it (`optionalText` turns "missing" into null) | Backend tests | `parsePatch()` keeps only the fields actually sent |
| 2026-12-07 | Email could be changed without re-entering the password | Automated security review | `currentPassword` is required to change the email, and other sessions are signed out |

## 5. Known limitations
- No end-to-end browser test suite yet (Playwright planned).
- Accessibility has not yet been audited with automated tools (axe/Lighthouse) or a screen reader.
