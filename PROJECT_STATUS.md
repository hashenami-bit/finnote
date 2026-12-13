# FINNOTE — Project Status

**Module:** UDE5007CM Web Development · **Project:** FINNOTE (personal finance tracker)
**Current phase:** Phases 1–5 done. Phase 6 (deploy) is live since 2026-12-07; a few P1 items are left. Phase 7 (report and demo) is yours.
**Last updated:** 2026-12-09
**Repo:** https://github.com/hashenami-bit/finnote (private)
**Live URL:** https://finnote-kng5.onrender.com (health check ok on 2026-12-09)
**Deadline:** TBA in the brief. Ask the tutor and write the date here.

Legend: ✅ done · 🟡 partly done · ⬜ not started · 🔴 risk or blocker

## 0. Summary (2026-12-07)
| Area | State | Evidence |
|---|---|---|
| Backend REST API (auth, accounts, transactions, transfers, goals, budgets, recurring, analytics, CSV) | ✅ | `server/src`, [api-documentation](docs/api-documentation.md) |
| Database (10 tables, CHECK rules, indexes, migrations, seed) | ✅ | `server/prisma`, [database-design](docs/database-design.md) |
| Frontend (13 pages, responsive, light/dark, accessible charts) | ✅ | `client/src`, checked at 375 / 768 / 1280 px |
| Automated tests | ✅ 110/110 pass | [test-evidence](docs/test-evidence/2026-12-07-api-tests.txt) |
| Security audit + code review | ✅ no red items; all yellows fixed or documented | [testing-plan §4](docs/testing-plan.md), [decisions](docs/decisions.md) |
| Docs: installation, user guide, deployment, decisions, journal | ✅ drafts | `docs/` |
| Deployment (Render + Neon) | ✅ live since 2026-12-07 | [deployment guide](docs/deployment.md), `render.yaml` |
| E2E browser tests (Playwright) | ✅ 4/4 pass (2026-12-09) | [e2e evidence](docs/test-evidence/2026-12-09-e2e-tests.txt), `e2e/` |
| Accessibility audit | ⬜ P1 | |
| Technical report, ER diagram export, screenshots, video, viva prep | ⬜ yours | brief's 8 report sections |

**Decisions taken by default (you said "start everything"):** D1 guided build (Claude wrote the code, so **you must study it and write the report yourself**), D2 Render + **Neon** (Render's free DB expires after 30 days), D3 UZS only, D4 budgets added, D5 goals track only, D6 private repo, D7 deadline still unknown.

---

## 1. Audit: what exists today

| Item | Finding |
|---|---|
| Folder | `~/Desktop/projects/Web Development/` holds only `PROJECT_SPECIFICATION.md`, the official brief (`ude5007cm-wd-cw_v2_f_104966_s_ntb.docx`) and this file. |
| Code | None. No `client/`, `server/`, `package.json` or database yet. |
| Git | **Not a git repository.** No commits and no GitHub remote. |
| Related folders | `../FINNOTAI` is a separate Next.js marketing site for the FINNOTE AI product, and `../finnoteaitest` is its Wix code. **Neither is reused for the coursework.** The stacks differ, and the coursework must be new work. Only the brand name and look may be reused. |

### Tools on this Mac (checked 2026-12-07)

| Tool | Version | Status |
|---|---|---|
| Node.js | 26.9.0 | ✅ Supported by Prisma (`>=26`), Express and argon2. Pin it in `.nvmrc` and in the host settings. |
| npm / pnpm | 12.2.3 / 10.34.7 | ✅ Plan uses **npm workspaces**: no extra tool to explain. |
| PostgreSQL | 17.11 (Homebrew service, running) | ✅ Use it for local dev. No Docker needed. |
| Docker | CLI 29.9.3, **Colima not installed** | 🟡 Not needed. Skip Docker Compose and use local Postgres to save RAM (8 GB Mac). |
| git / gh | 2.54 / 2.101, logged in as `hashenami-bit` | ✅ |
| Vercel CLI | installed | ✅ Render/Railway CLIs are not needed (both deploy from GitHub). |

### Package versions (npm registry, 2026-12-07)

| Package | Latest | Decision |
|---|---|---|
| prisma | `latest` tag is **8.0.0-rc.40 (a release candidate, not final)**. Last stable is 7.10.1. | 🔴 **Pin Prisma 7.10.x**, not the RC. Check the Prisma 7 setup docs (config file, driver adapter) in Phase 1. |
| typescript | 7.0.2 | 🔴 typescript-eslint 8.74 supports only TS `<6.1`. **Pin TypeScript to 6.0.x** (check in Phase 1) so linting works. |
| express | 5.3.0 | ✅ Express 5 (async errors reach the error handler automatically). |
| react / vite / tailwindcss | 19.3.1 / 8.4.1 / 4.3.5 | ✅ |
| react-router / @tanstack/react-query | 8.5.3 / 5.108.6 | ✅ (React Router used in plain "library" mode, not framework mode) |
| recharts / lucide-react | 3.11.3 / 1.88.0 | ✅ |
| zod | 4.6.7 | ✅ shared by client and server |
| argon2 / helmet / express-rate-limit | 0.45.2 / 8.3.0 / 8.7.5 | ✅ |
| vitest / supertest / @playwright/test | 5.1.2 / 7.3.2 / 1.65.2 | ✅ |

---

## 2. Spec vs. official brief: conflicts and gaps

The official brief wins whenever the two disagree (spec §14 rule 17).

| # | Topic | Spec says | Brief says | Action |
|---|---|---|---|---|
| G1 | 🔴 **AI use** | Claude builds the app | Category **Amber**: AI may not "produce a complete application or report for submission". Code must be "significantly modified, tested and understood". A **viva** (spoken exam) and a live walk through **your own code and commit history** check this. | **Decision D1 below.** This is the biggest risk to the grade. |
| G2 | 🔴 **Report structure** | 11 sections (§13) | **8 fixed numbered sections**, each tied to marks. Missing a section = 0 for that criterion. | Use the brief's 8 sections. The spec list is dropped. |
| G3 | 🔴 Report §2 evidence | not mentioned | Annotated screenshots of **real traffic from the deployed app** (DevTools or Postman), for ≥2 endpoints: method, URI, headers, body, success **and** failure codes. DNS, ports, origins, TLS, CORS. | Plan endpoints with clear failure cases. Capture traffic after deploy. |
| G4 | 🔴 Report §3 | not mentioned | Production config, secrets, port binding, TLS/proxy, DB SSL, security headers, CORS, **request size limits**, rate limits, **plus a comparison with self-hosting on Nginx + a process manager**. | Add `express.json({ limit })`, keep config files tidy for screenshots, write `docs/nginx-comparison.md` notes. |
| G5 | 🟡 Report §6 | not mentioned | Justify 4 choices against a rejected alternative, **with references**: (a) Express vs e.g. Flask/NestJS, (b) Postgres + Prisma vs e.g. raw `pg`/MongoDB, (c) sessions vs JWT, (d) host vs another host. | Keep a `docs/decisions.md` log (one entry per decision, with sources) from Phase 1 on. |
| G6 | 🟡 Deliverables | README, docs/ | Also needs an **Installation guide** and a **User guide**, an ER diagram, API docs, a 5–10 min video, a live demo + viva of 10–15 min. | Added `docs/installation-guide.md` and `docs/user-guide.md` to the plan. |
| G7 | 🟡 **Budgets** | not in spec | Brief theme 7 "Personal Finance Tracker" lists **Budget planning** and **Monthly reports**. | **Decision D4:** add monthly category budgets (small, high value). |
| G8 | 🟡 **Multimedia** (LO3) | not mentioned | Report §5 asks for "multimedia or dynamic content". | Charts (dynamic), landing-page images/illustration, and optional receipt-photo upload later. Keep it light. |
| G9 | 🟢 CSS framework | Tailwind | "Bootstrap **or equivalent**" | Tailwind counts as equivalent. Justify it in the report. |
| G10 | 🟢 Auth | server sessions + cookies | "JWT **or** Sessions" | Sessions are allowed. Good topic for report §6(c). |
| G11 | 🟢 Tables | 8–9 tables | min. 3 related tables | Already exceeded. |
| G12 | 🔴 **Brief is confidential** | — | "Must not be … posted on any website." | The `.docx` brief must **never** be committed to GitHub. Add it to `.gitignore` before the first commit. |
| G13 | 🟡 Evidence of own thinking | — | Keep a record of how your thinking developed (versioned docs, journal). | Keep `docs/dev-journal.md`: one short entry per work session, in your own words. |

---

## 3. Proposed final architecture

**Recommended shape: one app, one origin.**
The Express server serves the API at `/api/v1/*`. In production it also serves the built React files. The frontend and the API then share one **origin** (scheme + domain + port).

Why:
- Session cookies work without `SameSite=None` and third-party-cookie problems. Safari and Chrome block many cross-site cookies.
- No CORS (the browser rule about which other sites may call your API) is needed in production. Only `localhost:5173` is allowed in dev. This is easy to explain in report §2.
- There is only one service to deploy, watch and keep awake.

```text
Browser (React SPA)
   │  HTTPS, same origin, session cookie (HttpOnly, Secure, SameSite=Lax)
   ▼
Host's TLS proxy (Render/Railway)  ──►  Node.js + Express 5 (PORT from env)
                                          ├─ helmet, rate-limit, body size limit, CSRF check
                                          ├─ /api/v1/*  → routes → controllers → services → Prisma
                                          └─ /*         → built React files (client/dist)
                                                     │  SSL connection
                                                     ▼
                                            PostgreSQL (managed)
```

### Folder structure (npm workspaces)

```text
Web Development/            ← git repo root (the brief .docx is git-ignored)
├── client/                 React 19 + TypeScript + Vite + Tailwind 4
│   └── src/{components,pages,layouts,hooks,services,contexts,types,utils,assets}
├── server/                 Express 5 + TypeScript
│   ├── src/{config,controllers,middleware,routes,services,validators,utils}/ + index.ts
│   ├── prisma/{schema.prisma,migrations/,seed.ts}
│   └── tests/              Vitest + Supertest (separate test database)
├── shared/                 Zod schemas + TS types used by BOTH client and server
├── e2e/                    Playwright end-to-end tests (Phase 5)
├── docs/                   architecture, database-design (ER), api-documentation,
│                           testing-plan, installation-guide, user-guide,
│                           decisions, nginx-comparison, dev-journal
├── PROJECT_SPECIFICATION.md · PROJECT_STATUS.md · README.md
├── package.json (workspaces) · .nvmrc · .gitignore · .env.example
```

### Key technical decisions (proposed, need approval)

| Area | Proposal | Reason |
|---|---|---|
| Money | PostgreSQL `NUMERIC(14,2)`. Prisma returns it as `Decimal`. The API sends amounts as **strings** (e.g. `"125000.00"`). The client shows them with `Intl.NumberFormat('uz-UZ')`. | No floating-point errors. Easy to explain. |
| Currency | **UZS only in v1.** Keep a `currency` column fixed to `'UZS'` by a CHECK rule. | Spec allows one currency. Avoids made-up exchange rates. See D3. |
| Balances | **Derived, not stored**: balance = opening + income − expense + transfers in − transfers out, computed by one SQL query. | Never goes out of sync after edits or deletes. |
| Transfers | Separate `transfers` table. Inside one DB transaction: lock both account rows (`SELECT … FOR UPDATE`), check funds, then insert. No overdraft. Same currency only. | Atomic. Not counted as income or expense. |
| Auth | Random 32-byte session token in an `HttpOnly; Secure; SameSite=Lax` cookie. Only its **SHA-256 hash** is stored in `sessions`. 7-day expiry, rolling. Password hashing with **Argon2id**. | Logout and expiry really work on the server. JWT can't be revoked easily. Good for report §6(c). |
| CSRF | SameSite=Lax + same origin, **plus** a check that state-changing requests carry the right `Origin` and a custom header (`X-Requested-With`). A synchronizer token can be added if the tutor wants more. | Simple, standard (OWASP), easy to demo. |
| Validation | Zod schemas in `shared/`: used by forms (client-side validation) **and** by server middleware. | One source of truth. Server is still the authority. |
| Errors | One error middleware. Every error looks like `{ error: { code, message, details? } }`. | Consistent, documented. |
| Data access | Prisma for CRUD. **Parameterized** raw SQL (`$queryRaw` tagged templates) for analytics sums. | Shows real SQL skill (LO4) and SQL-injection safety in report §4. |
| Ownership | Every query filters by `userId` from the session. Someone else's record returns **404** (not 403), so record IDs don't leak. | Spec §4.1, security tests. |
| Savings goals | Contributions are **tracking records only** (no money moves between accounts) in v1. | Simple and clear. See D5. |
| Recurring | v1: user clicks "Post due items" (manual, no duplicates thanks to a unique key per date). No hidden scheduler is claimed. | Spec §4.8 honesty rule. |
| Hosting | **Render** web service (one service) + managed Postgres. See D2 (free-tier limits). | On the brief's list. Deploys from GitHub. HTTPS by default. |

### Database (first version)

`users`, `sessions`, `accounts`, `categories` (built-in rows have `user_id = NULL`), `transactions`, `transfers`, `savings_goals`, `savings_contributions`, **`budgets`** (new, per category per month), `recurring_transactions` (optional).
Rules: foreign keys, `CHECK (amount > 0)`, `CHECK (source <> destination)`, enum types, and indexes on `(user_id, transaction_date)`, `(account_id)` and `(user_id, category_id)`.

---

## 4. Decisions that need your answer

| ID | Question | My recommendation |
|---|---|---|
| **D1** 🔴 | **How do we build it so it stays your own work under the Amber AI rule?** | **Guided build.** I scaffold the project and explain each part. **You** type or change the key logic (auth, transfers, balances, one analytics query). You make the commits yourself. You keep the dev journal. I give you a short "explain it back" quiz after each phase to prepare for the viva. You also write the report yourself; I only outline, review and proofread it. Declare all AI use in report §8. |
| D2 | Hosting and database plan | Render web service + Postgres. Free tiers may sleep (slow first load) or expire. **Check the current limits in Phase 6.** You may need a paid plan for the demo week (a few USD), or a free Postgres such as Neon. No paid service is used without your yes. |
| D3 | UZS only? | Yes, UZS only in v1. |
| D4 | Add monthly budgets (brief theme 7)? | Yes, as core-plus (after transactions work). |
| D5 | Goal contributions move real account money? | No, tracking only in v1. |
| D6 | GitHub repo public or private? | **Private** during work (the project is graded). Before submission, make it public **or** add the tutor as a collaborator. Ask the tutor which one. |
| D7 | Deadline and demo week date | Unknown. Ask the tutor. It sets the pace. |

---

## 5. Development checklist (priority order)

Priority tags: **P0** = needed to pass or for big marks · **P1** = needed for 70%+ · **P2** = polish / optional.
Marks in brackets come from the brief's rubric.

### Phase 1: Foundation ✅
- [x] P0 `git init`. `.gitignore` covers `node_modules`, `.env*`, `dist`, **`*.docx`**. First commit **by you**.
- [x] P0 Private GitHub repo `finnote` and push (the gitleaks hook checks for keys).
- [x] P0 npm workspaces: `client`, `server`, `shared`. Add `.nvmrc` (Node 26).
- [x] P0 TypeScript (pinned to a version typescript-eslint supports), ESLint and Prettier in all three packages.
- [x] P0 Server: Express 5, `GET /api/v1/health` (checks the DB too), env loading with a Zod-checked config, `.env.example`.
- [x] P0 Prisma 7.10.x set up with the local Postgres 17: `finnote_dev` and `finnote_test` databases, plus a least-privilege DB user.
- [x] P0 Client: Vite + React + Tailwind 4. Dev proxy `/api → localhost:3000`.
- [x] P0 Scripts: `npm run dev` (both apps), `build`, `lint`, `test`.
- [x] P1 `docs/installation-guide.md` (first draft), `docs/decisions.md`, `docs/dev-journal.md`.
- [x] P1 Add a Project Stats card for this project.

### Phase 2: Database and backend core ✅  (Backend 15 · DB 13 · Security 12)
- [x] P0 Prisma schema + first migration (all core tables, CHECK rules, indexes). Seed the built-in categories.
- [x] P0 Auth: register, login, logout, me, profile, change-password. Argon2id, hashed session tokens, cookie flags.
- [x] P0 Middleware: `requireAuth`, Zod `validate`, error handler, helmet, body size limit, CORS (dev only), Origin/header CSRF check.
- [x] P0 Rate limit on login/register/change-password. Use the same "wrong email or password" message for both cases.
- [x] P0 Accounts CRUD + derived balance. Block deleting an account that has activity, or confirm a cascade.
- [x] P0 Categories (built-in + custom, type-checked).
- [x] P0 Transactions CRUD + filters (type/category/account/date/search), sorting, pagination.
- [x] P0 Transfers (atomic, row locks, funds check, same-account rejected).
- [x] P0 Savings goals CRUD + contributions + auto-"completed".
- [x] P1 Budgets (monthly limit per expense category).
- [x] P0 API tests (Vitest + Supertest): auth, ownership (user A can't see B), validation, transfer integrity, decimal precision.
- [x] P1 `docs/api-documentation.md` with request/response examples. `docs/database-design.md` with the ER diagram (dbdiagram.io or Mermaid; **you** finalise it).

### Phase 3: Frontend core ✅  (Frontend 12)
- [x] P0 Design tokens (light/dark), layout (sidebar + top bar), and base components (Button, Input, Select, Modal, Table, EmptyState, Toast).
- [x] P0 Pages: Landing, Register, Login (client-side validation with shared Zod).
- [x] P0 Protected routes + session context.
- [x] P0 Dashboard, Transactions, Accounts, Transfers, Savings Goals, Settings.
- [x] P0 Loading / error / empty / success states on every page.
- [x] P0 Responsive on 375 px / 768 px / 1280 px. Keyboard navigation and visible focus.
- [x] P1 Budgets page. Theme toggle saved to the profile.
- [x] P1 Black & red brand from the old FINNOTE AI site, Insights strip on the dashboard, new landing hero + FAQ (2026-12-07, D-18). Design canvas: Claude Design artifact, copy in `docs/design/claude-design-canvas/`.

### Phase 4: Integration and analytics ✅ (recurring done too)  (Integration 10)
- [x] P0 All pages use the real API (TanStack Query). No mock data anywhere.
- [x] P0 Dashboard metrics from the DB, with period filters (week / month / previous month / 3 months / custom).
- [x] P0 Analytics: income vs expense over time, expenses by category, monthly trend, goal progress, with a table alternative for each chart.
- [x] P1 CSV export (with formula-injection guard).
- [x] P2 CSV import (row report, duplicate warning). Recurring transactions (manual "post due").

### Phase 5: Quality assurance 🟡 (a11y audit left)
- [x] P0 Run all tests and save the output to `docs/test-evidence/`.
- [x] P0 Manual test table in `docs/testing-plan.md` (case, steps, expected, actual, pass/fail).
- [x] P0 Security checks: no auth, other user's IDs, bad input, rate limit, CSRF, expired session.
- [x] P1 Playwright E2E: register → account → transaction → transfer → goal (2026-12-09, 4 tests, `npm run test:e2e`).
- [ ] P1 Accessibility pass (Lighthouse/axe) and fixes.
- [x] P1 Code review + security audit on the full codebase (done by review agents; all findings fixed or documented)

### Phase 6: Deployment 🟡 live at https://finnote-kng5.onrender.com (2026-12-07)  (Server env 8 · Networking 8)
- [x] P0 Render free web service (Blueprint from `render.yaml`, Frankfurt) + Neon free project `finnote` (Frankfurt, Postgres 18). No paid plans.
- [x] P0 Production DB with SSL (`sslmode=require`, direct connection, pooling off). `prisma migrate deploy` + seed ran in the build. Health check: database ok.
- [ ] P1 Least-privilege app role in Neon (the app still uses the owner role `neondb_owner`).
- [x] P0 Env vars set on the host (never in git). `trust proxy` set. HSTS and the strict CSP are on in production.
- [x] P0 Verify on the live URL: register, CRUD, transfer, overdraft block, CSRF, 404 for others' records, logout, security headers, cookie flags (2026-12-07, `docs/test-evidence/2026-12-07-live-checks.md`). Successful login with the real password: student.
- [ ] P0 Capture DevTools/Postman traffic screenshots for report §2 (🟡 traffic log + 2 app screenshots saved in `docs/test-evidence/`; annotated DevTools screenshots still to take). Capture platform config screenshots for §3.
- [ ] P1 Uptime check or keep-awake plan for demo day. Write down how to recover.
- [ ] P1 Run `/claude-security` before going live.

### Phase 7: Academic submission ⬜  (Justification 12 · Code/docs/GitHub 5 · Report+demo 5 · plus the report part of every criterion)
- [ ] P0 Report, **8 sections as in the brief**, 2,000–2,500 words, **written by you** (I can outline, explain and proofread).
- [ ] P0 §6 justification: 4 decisions × a rejected alternative, with real references (Harvard or the required style, ask the tutor).
- [ ] P0 ER diagram, API docs, installation guide, user guide (with real screenshots).
- [ ] P0 5–10 min backup video uploaded to the LMS.
- [ ] P0 Viva practice: networking/HTTP, cookies vs JWT, TLS, CORS, deployment, why each tool. A practice quiz per phase.
- [ ] P0 AI use statement (tools + what for) in report §8.

---

## 6. Technical risks

| Risk | Level | Mitigation |
|---|---|---|
| Viva shows the code isn't understood (Amber AI rule) | 🔴 | D1 guided build, your own commits, dev journal, an explain-back quiz each phase. |
| Prisma `latest` is a release candidate | 🔴 | Pin 7.10.x. Check the Prisma 7 config steps in the docs before setup. |
| TypeScript 7 vs typescript-eslint | 🟡 | Pin TS 6.0.x. Re-check in Phase 1. |
| Free hosting sleeps or the DB expires before the demo | 🟡 | Check limits in Phase 6. Keep-awake or paid plan for demo week (with your yes). |
| Cross-site cookies blocked | 🟢 (solved by design) | One origin: Express serves the React build. |
| Money rounding errors | 🟢 | NUMERIC + Decimal + string amounts. Precision tests. |
| Balance drift after edits or deletes | 🟢 | Derived balances, not stored. |
| Race conditions on transfers | 🟡 | Row locks inside a DB transaction. Concurrency test. |
| Scope creep (CSV, recurring, budgets) | 🟡 | P0 first. P2 only after Phase 5 passes. |
| Brief `.docx` leaked to GitHub | 🔴 | `.gitignore` before the first commit. gitleaks hook. Check `git status` before each push. |
| Unknown deadline | 🟡 | Ask the tutor (D7). |
| 8 GB RAM | 🟢 | No Docker. Native Postgres. Playwright only in Phase 5. |

---

## 7. Next steps (in order)
1. ✅ Deployed (2026-12-07). ✅ Live checks M10/M11 done and traffic log saved (2026-12-07).
2. **You:** run `/claude-security` once before the live demo.
3. ✅ Playwright E2E done (2026-12-09). Claude can do next: accessibility audit, help with annotated DevTools screenshots for report §2.
4. **You:** write the report (8 sections from the brief), record the 5–10 min video, practise the viva (ask Claude for a quiz per topic).
