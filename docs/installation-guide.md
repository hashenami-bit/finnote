# Installation guide (local development)

## 1. Requirements
| Tool | Version | Check with |
|---|---|---|
| Node.js | 22.18+ (developed on 26) | `node -v` |
| npm | 10+ | `npm -v` |
| PostgreSQL | 15+ (developed on 17) | `psql --version` |
| Git | any recent | `git --version` |

## 2. Get the code
```bash
git clone https://github.com/hashenami-bit/finnote.git
cd finnote
npm install
```
npm 11.6+/12 may block install scripts. The project's `package.json` already allows the few packages that need one (Prisma, esbuild, fsevents) under `allowScripts`.

## 3. Create the database user and databases
Run in a terminal (the PostgreSQL server must be running):
```bash
psql -d postgres -c "CREATE ROLE finnote_app LOGIN CREATEDB PASSWORD 'choose-a-password';"
createdb -O finnote_app finnote_dev
createdb -O finnote_app finnote_test
```
`CREATEDB` is only needed locally: `prisma migrate dev` creates a temporary "shadow" database.

## 4. Configure environment variables
```bash
cp server/.env.example server/.env
```
Edit `server/.env`. Put your password into `DATABASE_URL` and `TEST_DATABASE_URL`. Set `SESSION_SECRET` to the output of `openssl rand -hex 32`. **Never commit `.env`** (it is git-ignored).

## 5. Create the tables and built-in categories
```bash
cd server
npx prisma migrate dev     # applies migrations and generates the Prisma client
npx prisma db seed         # adds the built-in income/expense categories
cd ..
```

## 6. Run
```bash
npm run dev
```
- Web app: http://localhost:5173 (Vite dev server; `/api` is forwarded to the API)
- API: http://localhost:3000/api/v1/health → `{"status":"ok", ...}`

## 7. Tests, lint, build
```bash
npm test             # API tests (uses finnote_test; its data is wiped)
npm run lint
npm run typecheck
npm run build        # builds shared, server and client
NODE_ENV=production npm start   # serves the API and the built client on PORT
```

## Troubleshooting
| Problem | Fix |
|---|---|
| `Invalid environment configuration` on start | A variable in `server/.env` is missing or too short. The message names it. |
| `P1001: Can't reach database server` | Start PostgreSQL (`brew services start postgresql@17` on macOS). |
| `403 CSRF_REJECTED` when calling the API from Postman | Add the header `X-Requested-With: FINNOTE` to POST/PATCH/DELETE requests. |
| `401 UNAUTHENTICATED` in Postman | Log in first with `POST /api/v1/auth/login`. Postman keeps the session cookie. |
