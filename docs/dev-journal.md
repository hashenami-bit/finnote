# Development journal

The brief asks students to "keep a record of how your thinking has developed".
Add a short entry after each work session **in your own words**: what you did, what you learned, what went wrong, and what you'd ask in the viva.

---

## 2026-12-07: Phase 0 + Phase 1
- Read the official brief and mapped it to the FINNOTE spec. Found that the report must follow the brief's 8 sections. Found missing items: budgets, multimedia, installation and user guides, and an Nginx comparison.
- Set up the monorepo (client / server / shared), PostgreSQL user and databases, Prisma schema and the first migration with CHECK rules.
- Gotcha: npm 12 blocks package install scripts. The `argon2` package needs one to compile, so I switched to `@node-rs/argon2`.
- Gotcha: TypeScript 7 is out, but the linter doesn't support it yet, so I pinned TS 6.0.
- Security review: changing the email now requires the current password.
- AI use: Claude Code (Anthropic) helped plan the architecture and generate the scaffolding. *Note here what you changed or rewrote yourself.*

## 2026-12-07: Phases 2–5
- Backend API built with 110 automated tests (auth, ownership, money integrity, CSV, analytics, limits).
- Frontend built: 13 pages, accessible charts with table views, light/dark theme, mobile layout.
- Production build tested locally. The strict CSP blocked an inline script, so it was moved to a file. Inline styles were removed from the CSP too, after checking that nothing broke.
- A security audit and a code review found no critical issues. Fixed: CSV memory limit, analytics range limit, session rotation and a 30-day maximum, open redirect, cache leak between users, goal status surprises, resume behaviour, time zone.
- Decision: expenses may overdraw an account, transfers may not (see decisions D-12).
- *Your turn:* write what you found hardest to understand, and practise explaining the transfer lock and the session cookie.
