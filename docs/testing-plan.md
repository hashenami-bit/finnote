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
| End-to-end (E2E) browser tests | Playwright + Chromium against the **production build** on `localhost:3100` and the test database | Login guard, sign-up validation, register → logout → wrong password → login, register → accounts → expense → transfer → overdraft block → goal → dashboard totals, no console/CSP errors |

The test database is migrated and seeded before the run. User data is wiped between test files. The tests refuse to run if the database name does not contain "test".

## 2. Automated API tests: 110 passed, 0 failed (2026-12-07, last run after the review fixes)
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
| hardening | 8 | session token replaced after a password or email change (an old stolen cookie stops working), sessions end 30 days after login, a CSV of only line breaks is stopped early, analytics range limit, page cap, 50-account and 50-rule caps |
| review-fixes | 4 | a goal the user marked complete stays complete after a name edit, explicit "make active" is kept, raising the target re-opens a goal, resuming a paused rule skips missed dates |

## 2b. End-to-end browser tests: 4 passed, 0 failed (2026-12-09)
Evidence: [test-evidence/2026-12-09-e2e-tests.txt](test-evidence/2026-12-09-e2e-tests.txt). Re-run with `npm run test:e2e`. It migrates and seeds the test database, builds the app, then starts it on port 3100 (about 1 minute). Reviewed by the code-review agent; its yellow items were fixed (2026-12-09). On failure, Playwright saves a screenshot and a trace in `test-results/` and an HTML report in `playwright-report/`.

| File | Test | What it proves |
|---|---|---|
| auth.spec | Not logged in → `/dashboard` | Protected pages send the visitor to the login page |
| auth.spec | Bad sign-up input | Form errors show in the browser, and no request reaches the API |
| auth.spec | Register → log out → wrong password → log in | Session cookie is HttpOnly and SameSite=Lax (page JavaScript cannot read it); after logout protected pages are closed; a wrong password shows an error |
| money-flow.spec | Full journey | Two accounts, a 150 000 expense, a 200 000 transfer, an overdraft transfer blocked with "Not enough money", balances 650 000 / 200 000, a goal at 25 %, dashboard total 850 000 with expenses 150 000 (the transfer is not counted as spending) |

Both journey tests also fail if the page logs any error: a script or style blocked by the Content Security Policy, a crash, or any failed request (404, 403, 429...). Only the failures the test causes on purpose are allowed: 401 from `/auth/me` while logged out, 401 for the wrong password, and 422 for the overdraft. Dashboard numbers are checked inside each card (Total balance 850 000, Expenses 150 000, Income 0).
Check that the tests can fail: with the expected balance changed to 651 000, the journey test failed and showed the real value (650 000). The change was then undone.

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
| M10 | Live deployment: HTTPS, cookie `Secure` + `__Host-` prefix | DevTools → Application → Cookies on the live URL | Cookie is `__Host-finnote_session; Secure; HttpOnly; SameSite=Lax` | ✅ Pass 2026-12-07 ([evidence](test-evidence/2026-12-07-live-checks.md)) | |
| M11 | Live traffic screenshots (report §2) | DevTools Network: `POST /auth/login` (200 and 401), `POST /transactions` (201 and 400) | Method, URL, headers, body and status visible | ✅ Pass 2026-12-07: full logs for 200/401/400/403/204/201 in [live-traffic.txt](test-evidence/2026-12-07-live-traffic.txt) | |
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
| 2026-12-07 | `?next=` login redirect could point to another site (`/\evil.com`, `/.//evil.com`) | Automated security review | Resolve against our origin, reject backslashes and control characters, collapse leading slashes |
| 2026-12-07 | Logging in as a second user could briefly show the first user's cached data | Automated security review | Clear the query cache on login, register and 401 |
| 2026-12-07 | A CSV made of 1 million blank lines could use about 100 MB of memory | Security audit agent | Parser stops after 1,101 lines (test added) |
| 2026-12-07 | Huge analytics ranges (year 0001 to 9999) | Security audit agent | Range of 10 years or less, dates 1900–2100 (test added) |
| 2026-12-07 | Session never expired while in use; token kept after password change | Security audit agent | 30-day absolute limit; token replaced (tests added) |
| 2026-12-07 | A goal the user marked complete was silently re-opened on a name edit | Code review agent | Status the user sets is kept (tests added) |
| 2026-12-07 | Resuming a paused recurring rule posted all missed months | Code review agent | Resume skips missed dates (test added) |
| 2026-12-07 | Server "today" was UTC, not Tashkent time | Code review agent | `TZ=Asia/Tashkent` in `render.yaml` |
| 2026-12-07 | Empty list after deleting the last row on the last page | Code review agent | Page number is clamped |
| 2026-12-07 | "Over budget by 0" when spent = limit | Code review agent | Shows "Limit reached" |

## 5. Known limitations
- E2E tests run in desktop Chromium only (no Firefox/Safari or phone-size run yet). They run locally, not in CI.
- Accessibility has not yet been audited with automated tools (axe/Lighthouse) or a screen reader.
