# FINNOTE: notes for Claude sessions

UDE5007CM Web Development coursework: a personal finance app (React + Express + PostgreSQL). Status and next steps are in `PROJECT_STATUS.md`. Requirements are in `PROJECT_SPECIFICATION.md`, but the official brief (`*.docx`, git-ignored, never publish) wins.

## Commands (run from repo root; the path has a space, so quote it)
- `npm run dev` - API on :3000 + Vite on :5173 (proxy `/api` → 3000)
- `npm test` - 118 Vitest/Supertest API tests on `finnote_test` (wiped; refuses DB names without "test")
- `npm run test:e2e` - 4 Playwright tests: builds the app, runs the prod server on :3100 against the TEST database (from `server/.env`), Chromium only
- `npm run typecheck` · `npx eslint .` · `npm run build` (order: shared → server → client)
- `cd server && npx prisma migrate dev --name <x>` - new migration. Hand-written CHECK constraints live in the init migration SQL
- `cd server && NODE_ENV=production PORT=3100 node --env-file=.env dist/index.js` - test the prod build locally (one origin + real CSP)
- Save test evidence: `(cd server && npx vitest run --reporter=verbose) > docs/test-evidence/<date>-api-tests.txt` (strip ANSI)

## Architecture rules
- Workspaces: `shared/` (Zod schemas + DTO types = API contract), `server/` (routes → controllers → services), `client/`.
- `@finnote/shared` resolves to `src` via the `development` export condition (tsx, Vite, tsc `customConditions`) and to `dist` in production.
- Server is ESM NodeNext: relative imports need `.js`. Prisma 7 client is at `server/src/generated/prisma/client.js` (git-ignored; `prisma generate`).
- Money: NUMERIC(14,2), strings in the API, `money()` on the server, BigInt cents (`client/src/lib/money.ts`) on the client. Never use floats.
- Balances are derived in SQL (`balance.service.ts`), never stored. Transfers lock account rows (`FOR UPDATE`, sorted ids).
- Raw SQL only via `$queryRaw` tagged templates / `Prisma.sql` (never `$queryRawUnsafe`).
- Other users' records → 404. PATCH bodies go through `parsePatch` (shared `optionalText` turns "missing" into null).
- State-changing requests need header `X-Requested-With: FINNOTE` (CSRF). Production CSP is `script-src 'self'; style-src 'self'`, so no inline scripts.
- Decisions with reasons are in `docs/decisions.md` (D-01…D-17). Add a new entry whenever a rule changes.

## Gotchas
- E2E runs with `NODE_ENV=production`, so the in-memory rate limits are on (sign-up: 5 per hour per IP). Each run starts a fresh server, and the suite signs up 2 users. Don't add many sign-ups to one run.
- npm 12 blocks install scripts. Allowed packages are listed in root `package.json` `allowScripts` (pinned versions). That's why we use `@node-rs/argon2`, not `argon2`.
- Pinned: TypeScript ~6.0 (typescript-eslint can't do TS 7), Prisma 7.10 (npm `latest` was an 8.0 RC).
- The iCloud nosync script renames `node_modules` → `node_modules.nosync`. ESLint and Prettier ignore `*.nosync`.
- `npm install` replaces the `node_modules` symlinks (root, server, client) with real folders, and iCloud may rename one to `node_modules 2`. After an install, run `ls -la` in each. If needed, move the old `.nosync` to the Trash, rename the new folder to `node_modules.nosync` and `ln -s node_modules.nosync node_modules`. Never commit `node_modules 2/`.
- Because of that symlink, `client/vite.config.ts` needs `resolve.preserveSymlinks: true`, or Vite dev crashes with "react-dom/client does not provide createRoot".
- The browser preview sets `PORT=5173`, which the API would take. `.claude/launch.json` runs `PORT=3000 npm run dev`.
- Colours: red = brand and money out, black = income and normal buttons (D-18). `Button` variants: `primary` (black), `brand` (red), `danger`.
- Prettier isn't applied repo-wide yet. Don't run `prettier --write` on existing files (it rewrites the whole file); format only new files.
- zsh doesn't word-split `$VAR`. Use arrays for curl header lists.
- Per-user caps (D-17, D-19): 50 accounts, 50 recurring rules, 10,000 transactions and transfers, 200 categories, 100 goals, 1,000 budgets, 1,000 contributions per goal (`USER_CAPS`, `assertUserCap`). Anything that inserts transactions must call `lockTransactionRoom` (per-user lock) inside its `$transaction`; every create path calls `assertStorageRoom` (503 once `DB_ROW_LIMIT` live rows). Tests that hit a cap seed rows with `createMany`, not the API.
- Production `trust proxy` = `TRUST_PROXY_HOPS` (default 1, not yet measured on Render; D-20). Measure with `LOG_CLIENT_IP=1`, then set it back to 0.
- Hosting: Render web (free, sleeps after 15 min) + Neon Postgres (Render's free DB is deleted after 30 days). `TZ=Asia/Tashkent` is set in `render.yaml`.

## Academic integrity
- Amber AI rule: the student must understand the code and write the report themself. Don't write report prose for submission; outline, explain, quiz and proofread instead.
- The brief also says submitted diagrams and screenshots "must be created and verified by the student", and the student records the video. Give click-by-click guides instead of making them.
- `report-prep/` (git-ignored) holds AI-made study material: report outline, AI-use facts, reference shortlist, viva pack, task guides. Never commit or submit it.
