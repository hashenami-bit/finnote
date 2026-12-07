# FINNOTE API documentation

## 1. Basics

| Item | Value |
|---|---|
| Base URL | `/api/v1` (for example `http://localhost:3000/api/v1`) |
| Format | JSON in, JSON out (`Content-Type: application/json`). Only CSV import uses `text/csv`. |
| Login | A session cookie. Name: `finnote_session` (development) or `__Host-finnote_session` (production). It is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. The server stores only a hash of the token. Sessions last 7 days and are extended while you use the app. |
| CSRF header | Every `POST`, `PATCH` and `DELETE` must send `X-Requested-With: FINNOTE`. Without it the answer is `403 CSRF_REJECTED`. If an `Origin` header is sent, it must be this site. |
| Money | Strings with 2 decimals, for example `"125000.00"`. Never numbers. Up to 12 digits before the point. Only UZS is supported. |
| Dates | Calendar dates are `"YYYY-MM-DD"`. Months are `"YYYY-MM"`. Timestamps are ISO 8601 (`2026-12-07T09:30:00.000Z`). |
| IDs | UUIDs. A malformed id gives `404`. |
| Caching | All API answers send `Cache-Control: no-store`. |

All endpoints below need a logged-in user, except `register`, `login`, `logout` and `health`.
Records of another user always answer `404` (never `403`), so ids do not leak.

### Error format

Every error has the same shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid",
    "details": [{ "path": "amount", "message": "Amount must be greater than zero" }]
  }
}
```

`details` appears only for validation errors.

### Status codes used

| Status | Code | Meaning |
|---|---|---|
| 200 | | OK |
| 201 | | Created |
| 204 | | Done, no body (deletes, logout, change password) |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `BAD_REQUEST` | Invalid input |
| 401 | `UNAUTHENTICATED`, `SESSION_EXPIRED`, `INVALID_CREDENTIALS` | Not logged in, session ended, wrong email or password |
| 403 | `CSRF_REJECTED`, `FORBIDDEN` | Missing security header, or built-in category cannot be deleted |
| 404 | `NOT_FOUND` | Not found, or belongs to someone else |
| 409 | `CONFLICT` | Duplicate name, or record still in use |
| 413 | `PAYLOAD_TOO_LARGE` | JSON over 100 KB or CSV over 1 MB |
| 422 | `INSUFFICIENT_FUNDS`, `CURRENCY_MISMATCH`, `GOAL_ARCHIVED` | Input is valid but the rule is broken |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Server problem (details are hidden) |

### Rate limits (per IP)

- Whole API: 600 requests per 15 minutes.
- `register`, `login`, `change-password`: 10 failed attempts per 15 minutes (successful ones are not counted).
- Limits are switched off when `NODE_ENV=test`.

### Pagination

List endpoints with pagination accept `page` (default 1) and `pageSize` (1-100, default 20) and return:

```json
{ "data": [ ... ], "page": 1, "pageSize": 20, "total": 134, "totalPages": 7 }
```

---

## 2. Health

### GET /health (no login)
Checks the server and the database.
```json
{ "status": "ok", "database": "ok", "dbLatencyMs": 3, "time": "2026-12-07T09:30:00.000Z" }
```

---

## 3. Auth

### POST /auth/register (no login)
Creates the user and logs them in (sets the cookie).

| Field | Rule |
|---|---|
| `name` | 2-80 characters |
| `email` | valid email, up to 254, stored in lower case |
| `password` | 8-128 characters, at least one letter and one number |

Success `201`:
```json
{ "user": { "id": "5f0c...", "name": "Aziza Karimova", "email": "aziza@example.com", "theme": "system", "createdAt": "2026-12-07T09:30:00.000Z" } }
```
Errors: `400 VALIDATION_ERROR`, `409 CONFLICT` (email already used), `429`.

### POST /auth/login (no login)
Body: `email`, `password`. Success `200`, same body as register, sets the cookie.
Errors: `400`, `401 INVALID_CREDENTIALS` (the same message for an unknown email and a wrong password), `429`.

### POST /auth/logout
Deletes the session on the server and clears the cookie. Always `204`.

### GET /auth/me
Returns `{ "user": { ... } }`. Errors: `401`.

### PATCH /auth/profile
Body (at least one): `name`, `email`, `theme` (`light`, `dark` or `system`). Returns `{ "user": { ... } }`.
Errors: `400`, `409` (email taken).

### POST /auth/change-password
Body: `currentPassword`, `newPassword` (same rules as register, and different from the current one). Success `204`. All other sessions of the user are logged out.
Errors: `400` (wrong current password has path `currentPassword`), `429`.

---

## 4. Categories

Built-in categories (`isDefault: true`) are shared by all users and read-only.

### GET /categories?type=INCOME|EXPENSE
Built-in plus your own categories, sorted by type then name.
```json
[
  { "id": "a1...", "name": "Food & groceries", "type": "EXPENSE", "isDefault": true },
  { "id": "b2...", "name": "Pets", "type": "EXPENSE", "isDefault": false }
]
```
Errors: `400` (bad `type`).

### POST /categories
Body: `name` (1-40), `type` (`INCOME` or `EXPENSE`). Success `201`: one category.
Errors: `400`, `409` (same name and type already exists, ignoring case, also against built-in ones).

### DELETE /categories/:id
Success `204`. Transactions that used it keep existing and get no category. Budgets for it are deleted.
Errors: `403 FORBIDDEN` (built-in), `404`.

---

## 5. Accounts

Account object:
```json
{
  "id": "c3...", "name": "Uzcard", "type": "CARD", "currency": "UZS",
  "openingBalance": "500000.00", "balance": "1250000.50", "transactionCount": 14,
  "createdAt": "2026-12-01T08:00:00.000Z", "updatedAt": "2026-12-05T12:10:00.000Z"
}
```
`balance` = opening balance + income - expenses + transfers in - transfers out. It is calculated on every request, never stored.

### GET /accounts
Array of account objects, oldest first.

### POST /accounts
| Field | Rule |
|---|---|
| `name` | 1-60, unique per user (ignoring case) |
| `type` | `CASH`, `BANK`, `CARD`, `SAVINGS`, `OTHER` |
| `openingBalance` | money, 0 or more, default `"0"` |

Success `201`. Errors: `400`, `409` (name used).

### GET /accounts/:id
One account object. Errors: `404`.

### PATCH /accounts/:id
Body (at least one): `name`, `type`, `openingBalance`. Returns the account. Errors: `400`, `404`, `409`.

### DELETE /accounts/:id
Success `204`. Errors: `404`, `409 CONFLICT` if it has transactions or transfers. Example message: `This account has 3 transaction(s) and 0 transfer(s). Delete or move them first.`

---

## 6. Transactions

Transaction object:
```json
{
  "id": "d4...", "title": "Weekly groceries", "amount": "185000.00", "type": "EXPENSE",
  "transactionDate": "2026-12-05", "description": "Korzinka",
  "account": { "id": "c3...", "name": "Uzcard" },
  "category": { "id": "a1...", "name": "Food & groceries" },
  "createdAt": "2026-12-05T10:00:00.000Z", "updatedAt": "2026-12-05T10:00:00.000Z"
}
```
`category` can be `null`.

### GET /transactions
Query (all optional):

| Field | Rule |
|---|---|
| `type` | `INCOME` or `EXPENSE` |
| `accountId`, `categoryId` | UUID |
| `from`, `to` | `YYYY-MM-DD`, inclusive. `from` must not be after `to` |
| `search` | up to 100 characters, matches title or description, ignores case |
| `sort` | `transactionDate` (default), `amount`, `title`, `createdAt` |
| `order` | `desc` (default) or `asc` |
| `page`, `pageSize` | see Pagination |

Success `200`: paginated list of transaction objects. Errors: `400`.

### POST /transactions
| Field | Rule |
|---|---|
| `accountId` | UUID of your account |
| `categoryId` | optional or `null`. Built-in or yours, and its type must equal `type` |
| `title` | 1-120 characters |
| `amount` | greater than 0, at most 2 decimals |
| `type` | `INCOME` or `EXPENSE` |
| `transactionDate` | real date `YYYY-MM-DD` |
| `description` | optional, up to 500 |

Success `201`. Errors: `400` (a type mismatch has details path `categoryId`), `404` (account or category not yours).

### GET /transactions/:id
One transaction. Errors: `404`.

### PATCH /transactions/:id
Any of the create fields (at least one). The final combination (new plus old values) is checked again. Send `"description": null` to clear it. Returns the transaction. Errors: `400`, `404`.

### DELETE /transactions/:id
`204`. Errors: `404`.

### GET /transactions/export
Same filters as the list, but no pagination. Returns a CSV file:
- `Content-Type: text/csv; charset=utf-8`
- `Content-Disposition: attachment; filename="finnote-transactions-2026-12-07.csv"`
- Columns: `date,title,amount,type,account,category,description`
- Cells starting with `= + - @` (or tab or carriage return) get a leading `'` so spreadsheets do not run them as formulas.

```csv
date,title,amount,type,account,category,description
2026-12-05,Weekly groceries,185000.00,EXPENSE,Uzcard,Food & groceries,Korzinka
```

### POST /transactions/import
Send the CSV text as the body with `Content-Type: text/csv` (up to 1 MB, up to 1000 data rows). The header row must be exactly `date,title,amount,type,account,category,description`.

Row rules: valid date, amount above 0 with up to 2 decimals, type `INCOME`/`EXPENSE`, account name must be one of your accounts, category (optional) must exist and match the type. Valid rows are saved in one database transaction. A row with the same account, date, title, amount and type as an existing one (or an earlier row in the file) is counted as a duplicate and skipped. Row numbers count the header as row 1.

Success `200`:
```json
{ "imported": 2, "rejected": [ { "row": 4, "reason": "Account \"Humo\" does not exist" } ], "duplicates": 1 }
```
Errors: `400` (wrong header, empty body, wrong content type, unclosed quote, over 1000 rows), `413`.

---

## 7. Transfers

Transfers move money between your own accounts. They are never income or expense.

Transfer object:
```json
{
  "id": "e5...", "amount": "300000.00", "transferDate": "2026-12-06", "description": "Top up card",
  "sourceAccount": { "id": "c3...", "name": "Cash" },
  "destinationAccount": { "id": "c4...", "name": "Uzcard" },
  "createdAt": "2026-12-06T07:00:00.000Z"
}
```

### GET /transfers?accountId=
Paginated list, newest first. `accountId` (optional) shows transfers going in or out of that account.

### POST /transfers
| Field | Rule |
|---|---|
| `sourceAccountId`, `destinationAccountId` | your accounts, must be different |
| `amount` | above 0, up to 2 decimals |
| `transferDate` | `YYYY-MM-DD` |
| `description` | optional, up to 300 |

Both account rows are locked inside a database transaction, the source balance is checked, then the transfer is saved. Success `201`.
Errors: `400`, `404` (an account is not yours), `422 INSUFFICIENT_FUNDS` (amount is more than the source balance), `422 CURRENCY_MISMATCH`.

### DELETE /transfers/:id
`204`. Errors: `404`, `422 INSUFFICIENT_FUNDS` (the destination account already spent the money, so its balance would go below zero).

---

## 8. Savings goals

Contributions are tracking records only. No money moves between accounts.

Goal object (the list has no `contributions`; `GET /goals/:id` and the contribution endpoints include them, newest first):
```json
{
  "id": "f6...", "name": "Laptop", "targetAmount": "8000000.00", "savedAmount": "2500000.00",
  "progressPercent": 31.2, "targetDate": "2027-06-01", "description": null, "status": "ACTIVE",
  "contributions": [
    { "id": "g7...", "amount": "500000.00", "contributionDate": "2026-12-01", "description": "Salary share", "createdAt": "2026-12-01T09:00:00.000Z" }
  ],
  "createdAt": "2026-11-01T09:00:00.000Z", "updatedAt": "2026-12-01T09:00:00.000Z"
}
```
`progressPercent` is 0-100, rounded down to one decimal. `status` is `ACTIVE`, `COMPLETED` or `ARCHIVED`.

### GET /goals
Array of goals, newest first.

### POST /goals
Body: `name` (1-80), `targetAmount` (above 0), `targetDate` (optional date), `description` (optional, up to 500). Success `201`. Errors: `400`.

### GET /goals/:id
One goal with `contributions`. Errors: `404`.

### PATCH /goals/:id
Any of `name`, `targetAmount`, `targetDate` (or `null`), `description`, `status`. At least one. Status rules: `COMPLETED` and `ARCHIVED` are kept as sent. `ACTIVE` (or a new target without a status) is re-checked against the saved amount: saved at or above target gives `COMPLETED`, below gives `ACTIVE`. Returns the goal. Errors: `400`, `404`.

### DELETE /goals/:id
`204`. Its contributions are deleted too. Errors: `404`.

### POST /goals/:id/contributions
Body: `amount` (above 0), `contributionDate`, `description` (optional, up to 300). Success `201` with the updated goal. An `ACTIVE` goal becomes `COMPLETED` when saved is at least the target.
Errors: `400`, `404`, `422 GOAL_ARCHIVED`.

### DELETE /goals/:id/contributions/:contributionId
Returns `200` with the updated goal. A `COMPLETED` goal goes back to `ACTIVE` if saved drops below the target. Errors: `404`.

---

## 9. Budgets

Budget object:
```json
{
  "id": "h8...", "month": "2026-12", "limitAmount": "1500000.00", "spentAmount": "620000.00",
  "remainingAmount": "880000.00", "usedPercent": 41.3,
  "category": { "id": "a1...", "name": "Food & groceries" }
}
```
`spentAmount` is the sum of EXPENSE transactions of that category in that month. `remainingAmount` can be negative. `usedPercent` is not capped at 100 but never goes above 999.

### GET /budgets?month=YYYY-MM
`month` is required. Returns an array sorted by category name. Errors: `400`.

### POST /budgets
Body: `categoryId` (an expense category you can see), `month` (`YYYY-MM`), `limitAmount` (above 0). Success `201`.
Errors: `400` (income category, path `categoryId`), `404`, `409` (budget for this category and month exists).

### PATCH /budgets/:id
Body: `limitAmount`. Returns the budget. Errors: `400`, `404`.

### DELETE /budgets/:id
`204`. Errors: `404`.

---

## 10. Recurring transactions

Rules that can create transactions. Nothing runs by itself: the user must call `/run` (there is no background scheduler).

Rule object:
```json
{
  "id": "i9...", "title": "Rent", "amount": "2000000.00", "type": "EXPENSE", "frequency": "MONTHLY",
  "startDate": "2026-10-01", "endDate": null, "nextExecutionDate": "2027-01-01", "isActive": true,
  "account": { "id": "c3...", "name": "Uzcard" },
  "category": { "id": "j1...", "name": "Housing & rent" }
}
```

### GET /recurring-transactions
Array, sorted by next execution date.

### POST /recurring-transactions
Body: `accountId`, `categoryId` (optional, must match `type`), `title` (1-120), `amount` (above 0), `type`, `frequency` (`WEEKLY`, `MONTHLY`, `YEARLY`), `startDate`, `endDate` (optional, not before `startDate`). `nextExecutionDate` is set to `startDate`. Success `201`.
Errors: `400`, `404`.

### PATCH /recurring-transactions/:id
Any of `title`, `amount`, `categoryId`, `endDate`, `isActive` (at least one). Returns the rule. Errors: `400`, `404`.

### DELETE /recurring-transactions/:id
`204`. Transactions already created stay.

### POST /recurring-transactions/run
No body. For each active rule of the user that is due (next date is today or earlier, and not after `endDate`), creates the missing transactions and moves `nextExecutionDate` forward. At most 100 per rule per call. Running it twice never makes duplicates (a unique key on rule + date).
```json
{ "created": 3 }
```

---

## 11. Analytics

All five use `from` and `to` (`YYYY-MM-DD`, both required, `from` not after `to`) except trends. Transfers are never counted as income or expense. Errors: `400`.

### GET /analytics/overview?from&to
```json
{
  "from": "2026-12-01", "to": "2026-12-31",
  "totalBalance": "4050000.00", "income": "3000000.00", "expenses": "650000.00",
  "netCashFlow": "2350000.00", "savingsRate": 78.3, "accountCount": 2, "transactionCount": 5
}
```
`totalBalance` is the all-time balance of all accounts (the date range does not change it). `savingsRate` = net / income x 100, one decimal, `null` when income is 0.

### GET /analytics/income-expenses?from&to
Day buckets if the range is 62 days or less, otherwise month buckets. Empty buckets are included with `"0.00"`.
```json
{ "granularity": "month", "points": [ { "period": "2026-11-01", "income": "0.00", "expenses": "0.00" }, { "period": "2026-12-01", "income": "3000000.00", "expenses": "650000.00" } ] }
```

### GET /analytics/categories?from&to&type=EXPENSE|INCOME
`type` defaults to `EXPENSE`. Sorted by total, biggest first. No category is shown as `Uncategorized`. `percent` has one decimal.
```json
[ { "categoryId": "a1...", "name": "Food & groceries", "total": "500000.00", "percent": 76.9 },
  { "categoryId": null, "name": "Uncategorized", "total": "50000.00", "percent": 7.6 } ]
```

### GET /analytics/trends?months=6
`months` is 1-24 (default 6). Last N calendar months including the current one, oldest first, zero-filled. No `from`/`to`.
```json
[ { "month": "2026-11", "income": "3000000.00", "expenses": "1200000.00" }, { "month": "2026-12", "income": "0.00", "expenses": "0.00" } ]
```

### GET /analytics/accounts?from&to
Per account (sorted by name). `balance` is the current all-time balance.
```json
[ { "accountId": "c3...", "name": "Cash", "income": "3000000.00", "expenses": "450100.00",
    "transfersIn": "0.00", "transfersOut": "400000.00", "balance": "3149900.00" } ]
```

---

## 12. Try it with curl

Start the server (`npm run dev -w server`, port 3000 unless you set `PORT`). `-c` saves cookies, `-b` sends them.

```bash
BASE=http://localhost:3000/api/v1
H='X-Requested-With: FINNOTE'

# 1. Register (also logs in and saves the cookie)
curl -c jar.txt -X POST $BASE/auth/register -H "$H" -H 'Content-Type: application/json' \
  -d '{"name":"Aziza Karimova","email":"aziza@example.com","password":"Passw0rd123"}'

# 2. Log in again later
curl -c jar.txt -X POST $BASE/auth/login -H "$H" -H 'Content-Type: application/json' \
  -d '{"email":"aziza@example.com","password":"Passw0rd123"}'

# 3. Create an account (copy the "id" from the answer)
curl -b jar.txt -X POST $BASE/accounts -H "$H" -H 'Content-Type: application/json' \
  -d '{"name":"Uzcard","type":"CARD","openingBalance":"500000.00"}'

# 4. Create a transaction (use your account id)
curl -b jar.txt -X POST $BASE/transactions -H "$H" -H 'Content-Type: application/json' \
  -d '{"accountId":"PUT-ACCOUNT-ID-HERE","title":"Groceries","amount":"185000.00","type":"EXPENSE","transactionDate":"2026-12-05"}'

# 5. See the new balance (500000.00 - 185000.00 = 315000.00)
curl -b jar.txt $BASE/accounts
```
`GET` requests do not need the `X-Requested-With` header. Do not share `jar.txt`: it holds your session.
