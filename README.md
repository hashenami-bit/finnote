# FINNOTE

Personal finance management web app. Record income and expenses across accounts, move money between your own accounts, track savings goals and monthly budgets, and see where your money goes, all in Uzbekistani soʻm (UZS).

University coursework for **UDE5007CM Web Development** (full-stack capstone).

| | |
|---|---|
| Live app | https://finnote-kng5.onrender.com (free plan: the first visit after 15 min idle takes about 1 min) |
| Status | See [PROJECT_STATUS.md](PROJECT_STATUS.md) |
| Spec | [PROJECT_SPECIFICATION.md](PROJECT_SPECIFICATION.md) |

## Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, Recharts, react-hook-form
- **Backend:** Node.js, Express 5, TypeScript, Zod validation, REST API under `/api/v1`
- **Database:** PostgreSQL 17 with Prisma 7 migrations
- **Security:** Argon2id password hashing, server-side sessions in HttpOnly cookies, CSRF header + Origin check, Helmet security headers, rate limiting, request size limits, per-user data isolation

## Project layout
```
client/   React single-page app
server/   Express API, Prisma schema, migrations, tests
shared/   Zod schemas and TypeScript types used by both sides
docs/     installation guide, user guide, API docs, database design, decisions, testing plan
```

## Quick start
See [docs/installation-guide.md](docs/installation-guide.md). In short:
```bash
npm install
cp server/.env.example server/.env   # then fill in the values
cd server && npx prisma migrate dev && npx prisma db seed && cd ..
npm run dev                           # http://localhost:5173
```

## Documentation
- [Installation guide](docs/installation-guide.md)
- [User guide](docs/user-guide.md)
- [API documentation](docs/api-documentation.md)
- [Database design and ER diagram](docs/database-design.md)
- [Testing plan and results](docs/testing-plan.md)
- [Deployment guide (Render + Neon)](docs/deployment.md)
- [Technical decisions](docs/decisions.md)

## Academic integrity
AI tools (Claude Code) were used to assist planning, scaffolding and debugging, as allowed by the module's Amber AI category. All AI use is declared in the technical report.
