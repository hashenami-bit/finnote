# Live checks on https://finnote-kng5.onrender.com (2026-12-07)

Test account: `live-test@finnote.test` (password chosen and typed by the student, not stored anywhere in the repo).
Requests were sent from the browser on the live site (same origin, session cookie) and with curl.

| Check | Request | Expected | Result |
|---|---|---|---|
| Health | `GET /api/v1/health` | 200, database ok | ✅ 200 `{"status":"ok","database":"ok"}` |
| Security headers | `GET /` | CSP `script-src 'self'; style-src 'self'`, HSTS, nosniff, frame blocking | ✅ all present |
| Register | `POST /auth/register` | 201 + session cookie | ✅ 201 |
| Cookie flags (M10) | `Set-Cookie` header | `__Host-finnote_session; HttpOnly; Secure; SameSite=Lax` | ✅ exact match; `document.cookie` cannot see it |
| Session | `GET /auth/me` | 200 when logged in, 401 after logout | ✅ 200 / 401 |
| Wrong login (M11) | `POST /auth/login` with unknown email | 401 | ✅ 401 `INVALID_CREDENTIALS` |
| Create account | `POST /accounts` ×2 | 201 | ✅ 201, 201 |
| Create transaction (M11) | `POST /transactions` | 201 | ✅ 201 |
| Invalid transaction (M11) | empty title, negative amount, month 13 | 400 | ✅ 400 |
| Missing CSRF header | `POST /accounts` without `X-Requested-With` | 403 | ✅ 403 |
| Edit transaction | `PATCH /transactions/:id` | 200 | ✅ 200 |
| Transfer | `POST /transfers` 50 000 card → cash | 201, balances 950 000 / 50 000 | ✅ 201, card 950 000.00, cash 50 000.00 |
| Overdraft transfer | 99 999 999 from cash | 422 | ✅ 422 `INSUFFICIENT_FUNDS` |
| Total balance | `GET /analytics/overview` | transfers do not change the total: 1 000 000 | ✅ 1 000 000.00 |
| Delete transaction | `DELETE /transactions/:id` | 204 | ✅ 204 |
| Someone else's record | `GET /accounts/<unknown id>` | 404 | ✅ 404 |
| Logout | `POST /auth/logout` | 204, cookie cleared | ✅ 204 |

Successful login: `POST /auth/login` → 200, done by the student in the browser (password typed by the student, not recorded).

Full request/response logs (method, URL, headers, body, status) for report section 2: [2026-12-07-live-traffic.txt](2026-12-07-live-traffic.txt) — 200, 401, 400, 403, 204, 201.
Screenshots of the live app: [dashboard](screenshots/2026-12-07-live-dashboard.jpg), [transactions](screenshots/2026-12-07-live-transactions.jpg).
Optional for the report: real Chrome DevTools screenshots (Network tab, Application → Cookies) if the marker wants the DevTools window itself.
