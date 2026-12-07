# FINNOTE --- Project Specification

**Module:** UDE5007CM -- Web Development\
**Project:** FINNOTE -- Personal Finance Management Platform\
**Project type:** Full-stack web application\
**Target:** A high-quality academic submission (aspirational target:
80%+)\
**Primary currency:** Uzbekistani soʻm (UZS)\
**Status:** Project specification; verify all assessment details against
the official module brief.

------------------------------------------------------------------------

## 1. Project overview

FINNOTE is a web-based personal finance management application. It helps
individuals record income and expenses, manage financial accounts,
monitor savings goals, and understand their spending through clear
summaries and visual analytics.

The application should be practical, secure, responsive, and
straightforward to use. It is also an academic demonstration of
full-stack web development: frontend engineering, server-side
application logic, relational database design, REST API development,
authentication, validation, testing, and deployment.

### 1.1 Problem statement

People may have difficulty maintaining a clear picture of their finances
when records are spread across different accounts, notes, or
spreadsheets. They may also struggle to identify spending patterns,
track savings progress, and review their financial activity over time.

FINNOTE addresses these problems by providing one place to record and
review personal financial activity.

### 1.2 Objectives

1.  Build a functional full-stack web application.
2.  Implement secure registration, login, and session management.
3.  Allow users to manage income and expense transactions.
4.  Allow users to create and manage financial accounts.
5.  Support transfers between a user's own accounts.
6.  Provide savings goals and contribution tracking.
7.  Present dashboard summaries and useful analytics.
8.  Support transaction search, filtering, and CSV import/export.
9.  Deliver a responsive and accessible user interface.
10. Test the application and deploy a working production version.

------------------------------------------------------------------------

## 2. Scope and priorities

Build a reliable core product before adding optional polish. The
official assessment brief and marking rubric take precedence over this
document.

### 2.1 Core functionality

-   User registration, login, logout, and authenticated sessions.
-   User-specific data access and authorization.
-   Account creation and management.
-   Income and expense transaction CRUD.
-   Transaction categories.
-   Dashboard summaries based on real database data.
-   Transfers between accounts.
-   Savings goals and contributions.
-   Search, filtering, sorting, and pagination where appropriate.
-   Input validation and useful error states.
-   Responsive layout.
-   Automated and manual testing.

### 2.2 Additional functionality

Implement these after the core flows are stable:

-   Recurring transactions.
-   CSV import and export.
-   More detailed analytics and date-range comparisons.
-   Persistent light/dark theme preference.
-   Optional notifications or reminders.

Do not let optional features compromise the quality, correctness, or
completion of core requirements.

### 2.3 Out of scope unless explicitly approved

-   Connecting to real bank accounts or payment providers.
-   Moving real money.
-   Financial, investment, tax, or lending advice.
-   Paid third-party APIs.
-   AI-powered financial advice or chat features.

Use clearly labelled sample data only where needed for development or
demonstration. Never present sample data as a user's real financial
records.

------------------------------------------------------------------------

## 3. Target users and use cases

FINNOTE is intended for people who want a simple overview of their
personal finances, including students and young professionals.

Typical user journeys:

1.  A new user registers and creates their first account.
2.  The user records income and expenses.
3.  The user reviews their balance and recent activity.
4.  The user filters transactions by date, type, or category.
5.  The user transfers money between two of their accounts.
6.  The user creates a savings goal and records contributions.
7.  The user reviews charts and spending summaries.
8.  The user exports transaction records for personal use.

Prioritize clear labels, predictable navigation, accessible forms, and
useful empty states.

------------------------------------------------------------------------

## 4. Functional requirements

### 4.1 Authentication and profile

Users should be able to:

-   Register with the required account details.
-   Log in and log out.
-   Retrieve their current authenticated profile.
-   Update permitted profile details.
-   Change their password.
-   Maintain a secure session across page navigation.
-   Access only records belonging to their own user account.

Security requirements:

-   Hash passwords with Argon2id or another well-maintained
    password-hashing algorithm.
-   Never store plain-text passwords.
-   Use secure, HTTP-only cookies for session credentials.
-   Configure `Secure` and `SameSite` cookie attributes appropriately
    for the deployment environment.
-   Protect state-changing requests against CSRF where cookie-based
    authentication requires it.
-   Apply rate limits to sensitive authentication endpoints.
-   Validate and normalize user input.
-   Do not reveal whether an email exists through unnecessarily detailed
    authentication errors.

### 4.2 Dashboard

Display an at-a-glance financial overview using real persisted data:

-   Total balance across the user's accounts, with clear currency
    handling.
-   Income for the selected period.
-   Expenses for the selected period.
-   Net cash flow or savings for the selected period.
-   Recent transactions.
-   Expense breakdown by category.
-   Income-versus-expense comparison.
-   Savings goal progress.

Suggested date filters:

-   This week.
-   This month.
-   Previous month.
-   Last three months.
-   Custom date range.

Define every metric precisely. For example, distinguish current account
balance from net income during a selected period. Do not hardcode
dashboard figures.

### 4.3 Transactions

Users should be able to create, view, edit, and delete transactions.

A transaction should include:

-   ID.
-   Owner/user ID.
-   Account ID.
-   Optional category ID.
-   Title.
-   Amount.
-   Type: income or expense.
-   Transaction date.
-   Optional description.
-   Created and updated timestamps.

Requirements:

-   Amount must be greater than zero.
-   Type must be a valid supported value.
-   Account and category must belong to the authenticated user or be
    valid predefined categories.
-   Provide search and filters for type, category, account, and date.
-   Support sorting and pagination for larger result sets.
-   Use confirmation or a clear recovery strategy for destructive
    actions.
-   Ensure edits and deletions correctly update derived balances and
    analytics.

### 4.4 Accounts

Users can create and manage multiple accounts, for example:

-   Cash.
-   Bank account.
-   Savings account.
-   Other personal account.

An account should include:

-   ID and owner/user ID.
-   Name.
-   Account type.
-   Currency.
-   Opening balance.
-   Created and updated timestamps.

Account balance must be derived or maintained consistently from the
opening balance and associated financial activity. Choose one approach,
document it, and ensure all operations preserve consistency.

Do not silently combine balances from different currencies. Either
support one currency per user/account with explicit conversion rules, or
display separate currency totals. Do not invent exchange rates.

### 4.5 Transfers

Users can transfer funds between accounts they own.

Requirements:

-   Select a source account and destination account.
-   Enter a positive amount.
-   Optionally add a description and date.
-   Reject transfers to the same account.
-   Check available funds if overdrafts are not supported.
-   Update both accounts atomically in a database transaction.
-   Prevent cross-user transfers.
-   Represent transfers separately from income and expenses so they are
    not double-counted in analytics.

For the first release, restrict transfers to accounts using the same
currency unless explicit currency-conversion functionality is
implemented and documented.

### 4.6 Savings goals

Users can create goals with:

-   Name.
-   Target amount.
-   Current amount or contribution history.
-   Optional target date.
-   Description.
-   Status.

Users should be able to:

-   Create, view, update, and delete goals.
-   Add contributions.
-   View progress as an amount and percentage.
-   Mark goals as completed when appropriate.

Prefer recording contributions as individual records so the contribution
history can be audited. Validate positive contribution amounts and
ownership of the goal.

### 4.7 Categories

Support income and expense categories. Provide sensible predefined
categories and, if time permits, allow users to create custom
categories.

A category must have a type so that an expense category cannot
accidentally be used for an income transaction. Validate category
ownership.

### 4.8 Recurring transactions (additional feature)

If implemented, recurring transactions should support:

-   Title, amount, type, account, and category.
-   Frequency (for example weekly, monthly, or yearly).
-   Start date and optional end date.
-   Next execution date.
-   Active/inactive status.

Design processing to avoid duplicate transactions. Document whether
recurring entries are generated by a scheduled job or manually by the
user. Do not claim automatic processing unless a reliable scheduler is
actually deployed.

### 4.9 Analytics

Provide visual summaries calculated from persisted records:

-   Income versus expenses over time.
-   Expense totals by category.
-   Monthly spending trends.
-   Savings progress.
-   Account activity.

Charts must have meaningful labels, accessible alternatives where
practical, date filters, and clear empty states. Explain how transfers
and different currencies are treated in calculations.

### 4.10 CSV import/export (additional feature)

Export transaction data to CSV. If importing is implemented:

-   Validate headers and data types.
-   Validate amounts, dates, transaction types, and account/category
    references.
-   Report accepted and rejected rows.
-   Prevent or warn about duplicate imports where practical.
-   Do not partially import a file without clearly reporting the
    outcome.
-   Protect against CSV formula injection when exporting untrusted text
    fields.

### 4.11 Themes and preferences

A light theme and dark theme may be provided. Persist the user's
preference where practical and ensure contrast, readability, and
consistency in both themes.

------------------------------------------------------------------------

## 5. Non-functional requirements

### Usability

-   Navigation should be consistent and predictable.
-   Forms should provide clear validation messages.
-   Loading, success, error, and empty states should be designed.
-   Destructive actions should be clear to the user.

### Accessibility

-   Use semantic HTML.
-   Ensure keyboard navigation.
-   Associate form labels with inputs.
-   Provide visible focus indicators.
-   Use sufficient color contrast.
-   Do not communicate information using color alone.

### Performance

-   Avoid unnecessary requests and expensive repeated calculations.
-   Paginate potentially large transaction lists.
-   Add appropriate database indexes.
-   Load charts and secondary content efficiently.

### Reliability and maintainability

-   Use typed interfaces and clear module boundaries.
-   Centralize error handling.
-   Keep configuration outside source code.
-   Provide database migrations and setup instructions.
-   Record important technical decisions.

### Privacy and security

-   Keep user data isolated by ownership.
-   Do not log passwords, session tokens, or sensitive financial
    details.
-   Store secrets in environment variables.
-   Use HTTPS in production.
-   Apply least-privilege database credentials.
-   Validate all data on the server, even when the frontend validates it
    too.

------------------------------------------------------------------------

## 6. Proposed technology stack

Use this stack unless repository inspection or the official assignment
brief gives a compelling reason to change it.

### Frontend

-   React.
-   TypeScript.
-   Vite.
-   Tailwind CSS.
-   React Router.
-   TanStack Query for server state.
-   Recharts for charts.
-   Lucide React for icons.

### Backend

-   Node.js.
-   Express.
-   TypeScript.
-   REST API.
-   Zod for request validation.

### Database and ORM

-   PostgreSQL.
-   Prisma ORM and migrations.

### Security

-   Argon2id for password hashing.
-   Server-side session management.
-   HTTP-only cookies.
-   Helmet.
-   Rate limiting.
-   Explicit CORS configuration.
-   CSRF protection appropriate to the chosen authentication design.

### Development and deployment

-   Git and GitHub.
-   Docker Compose for local services if useful.
-   A managed PostgreSQL database or suitable hosted database.
-   Hosting for frontend and backend.
-   Environment variables for local and production configuration.

Avoid adding dependencies without a clear need. Do not introduce paid
services or external APIs without approval.

------------------------------------------------------------------------

## 7. Architecture and repository structure

Use a clear separation between the frontend, backend, and database.

Suggested structure:

``` text
FINNOTE/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── contexts/
│   │   ├── types/
│   │   ├── utils/
│   │   └── assets/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── index.ts
│   ├── prisma/
│   │   └── schema.prisma
│   └── package.json
├── docs/
│   ├── architecture.md
│   ├── database-design.md
│   ├── api-documentation.md
│   └── testing-plan.md
├── PROJECT_SPECIFICATION.md
├── PROJECT_STATUS.md
├── docker-compose.yml
├── README.md
└── .gitignore
```

This is a proposal, not a requirement to force an existing repository
into this exact structure. Inspect the project first and adapt safely.

### Architecture principles

-   Frontend communicates with backend through documented API endpoints.
-   Backend owns business rules and authorization.
-   Database constraints protect data integrity.
-   Services contain reusable business logic.
-   Controllers handle HTTP concerns.
-   Middleware handles authentication, authorization, and common request
    processing.
-   Validation schemas are shared or consistently maintained.
-   Errors use a consistent response format.

------------------------------------------------------------------------

## 8. Database design

Create a normalized relational schema. The following entities are a
starting point; refine relationships and constraints during design.

### Users

-   `id`
-   `name`
-   `email` (unique)
-   `password_hash`
-   `created_at`
-   `updated_at`

### Sessions

-   `id`
-   `user_id`
-   `token_hash`
-   `expires_at`
-   `created_at`

Store a hash of the session token where feasible, not the raw token.

### Accounts

-   `id`
-   `user_id`
-   `name`
-   `account_type`
-   `currency`
-   `opening_balance`
-   `created_at`
-   `updated_at`

### Categories

-   `id`
-   `user_id` (nullable for predefined categories)
-   `name`
-   `type`
-   `created_at`

### Transactions

-   `id`
-   `user_id`
-   `account_id`
-   `category_id` (nullable if permitted)
-   `title`
-   `amount`
-   `type`
-   `description`
-   `transaction_date`
-   `created_at`
-   `updated_at`

### Transfers

-   `id`
-   `user_id`
-   `source_account_id`
-   `destination_account_id`
-   `amount`
-   `description`
-   `transfer_date`
-   `created_at`

### Savings goals

-   `id`
-   `user_id`
-   `name`
-   `target_amount`
-   `target_date`
-   `status`
-   `created_at`
-   `updated_at`

### Savings contributions

-   `id`
-   `goal_id`
-   `amount`
-   `contribution_date`
-   `description`
-   `created_at`

### Recurring transactions (optional)

-   `id`
-   `user_id`
-   `account_id`
-   `category_id`
-   `title`
-   `amount`
-   `type`
-   `frequency`
-   `start_date`
-   `end_date`
-   `next_execution_date`
-   `is_active`
-   `created_at`
-   `updated_at`

### Database rules

1.  Use foreign keys and appropriate deletion behavior.
2.  Index frequently queried fields, including ownership and date
    fields.
3.  Use PostgreSQL `NUMERIC` or integer minor units for money; never use
    floating-point database types for monetary values.
4.  Use database transactions for transfers and other multi-step
    financial operations.
5.  Ensure all records are scoped to their owner.
6.  Prevent invalid amounts and invalid relationships through validation
    and database constraints where appropriate.
7.  Document the entity relationships in an ER diagram.
8.  Decide and document how balances are calculated and kept consistent.

For JavaScript calculations, use a safe decimal strategy or integer
minor units. Do not rely on binary floating-point arithmetic for
financial calculations.

------------------------------------------------------------------------

## 9. REST API design

Use `/api/v1` as the API prefix.

### Authentication

``` text
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/logout
GET    /api/v1/auth/me
PATCH  /api/v1/auth/profile
POST   /api/v1/auth/change-password
```

### Accounts

``` text
GET    /api/v1/accounts
POST   /api/v1/accounts
GET    /api/v1/accounts/:id
PATCH  /api/v1/accounts/:id
DELETE /api/v1/accounts/:id
```

### Transactions

``` text
GET    /api/v1/transactions
POST   /api/v1/transactions
GET    /api/v1/transactions/:id
PATCH  /api/v1/transactions/:id
DELETE /api/v1/transactions/:id
```

### Transfers

``` text
GET    /api/v1/transfers
POST   /api/v1/transfers
```

### Savings goals

``` text
GET    /api/v1/goals
POST   /api/v1/goals
GET    /api/v1/goals/:id
PATCH  /api/v1/goals/:id
DELETE /api/v1/goals/:id
POST   /api/v1/goals/:id/contributions
```

### Analytics

``` text
GET    /api/v1/analytics/overview
GET    /api/v1/analytics/income-expenses
GET    /api/v1/analytics/categories
GET    /api/v1/analytics/trends
```

### Recurring transactions (optional)

``` text
GET    /api/v1/recurring-transactions
POST   /api/v1/recurring-transactions
PATCH  /api/v1/recurring-transactions/:id
DELETE /api/v1/recurring-transactions/:id
```

### Import/export (optional)

``` text
POST   /api/v1/transactions/import
GET    /api/v1/transactions/export
```

Every endpoint must have appropriate authentication, ownership checks,
validation, status codes, and error handling. Document request and
response examples as endpoints are implemented.

------------------------------------------------------------------------

## 10. UI/UX direction

The visual identity should feel like a premium, modern financial SaaS
product.

### Design principles

-   Minimalist and professional.
-   Clear information hierarchy.
-   Consistent spacing and typography.
-   Restrained use of accent colors.
-   Strong readability and accessible contrast.
-   Useful data visualization without visual clutter.
-   Responsive behavior across desktop, tablet, and mobile.

### Suggested visual direction

-   Light background: white or very light neutral grey.
-   Primary text: near-black.
-   Secondary text: neutral grey.
-   Dark theme: charcoal and near-black.
-   Use one restrained accent color consistently.
-   Avoid excessive gradients, decorative glass effects, and oversized
    rounded cards.

### Application navigation

Sidebar: - Dashboard. - Transactions. - Accounts. - Transfers. - Savings
Goals. - Recurring Transactions (if implemented). - Analytics. -
Settings.

Top navigation: - Current page title. - Search where relevant. - Date
filter where relevant. - User profile. - Theme toggle.

### Required pages

1.  Landing page.
2.  Registration.
3.  Login.
4.  Dashboard.
5.  Transactions.
6.  Accounts.
7.  Transfers.
8.  Savings Goals.
9.  Analytics.
10. Settings.

Add the recurring transactions page if that feature is implemented.

The interface must include loading, error, empty, success, and
validation states. Avoid building screens that look complete but are
connected only to mock data.

------------------------------------------------------------------------

## 11. Testing and quality assurance

Create a documented test plan and preserve evidence of actual test
execution.

### Functional tests

-   Registration and login.
-   Logout and session expiry.
-   Account creation, editing, and deletion.
-   Transaction creation, editing, and deletion.
-   Transaction filters and pagination.
-   Transfers.
-   Savings goals and contributions.
-   Dashboard calculations.
-   Analytics date filters.
-   CSV import/export if implemented.

### Security tests

-   Requests without authentication.
-   Attempts to access another user's records.
-   Invalid and malformed inputs.
-   Invalid credentials.
-   Session expiry and logout behavior.
-   Rate limiting.
-   CSRF protection where applicable.
-   Validation of ownership for related records.

### Financial integrity tests

-   Reject zero or negative transaction amounts.
-   Reject transfers to the same account.
-   Reject insufficient-funds transfers if overdrafts are unsupported.
-   Verify account balances after transaction edits and deletions.
-   Verify atomic transfers.
-   Verify decimal precision.
-   Verify that transfers are excluded from income and expense totals.
-   Test concurrent financial updates where practical.
-   Test recurring transaction idempotency if implemented.

### UI tests

-   Desktop, tablet, and mobile layouts.
-   Keyboard navigation.
-   Form validation and error messages.
-   Loading and empty states.
-   Navigation and protected routes.
-   Theme consistency.

Use suitable unit, integration, and end-to-end tests. Record what was
tested, the result, and any unresolved issues. Never report a test as
passing unless it has actually been run.

------------------------------------------------------------------------

## 12. Development roadmap

Work in small, verifiable phases. Update `PROJECT_STATUS.md` after each
phase.

### Phase 0 --- Repository audit and planning

-   Inspect the working directory and existing files.
-   Identify frameworks, dependencies, and current implementation.
-   Check Git status and existing branches.
-   Compare the repository with this specification.
-   Review the official assessment brief and marking rubric if
    available.
-   Identify risks and unresolved decisions.
-   Create `PROJECT_STATUS.md` and a prioritized checklist.
-   Propose the architecture before changing existing code.

**Deliverable:** Repository audit and approved implementation plan.

### Phase 1 --- Project foundation

-   Set up or verify frontend and backend projects.
-   Configure TypeScript and linting.
-   Configure environment variables.
-   Configure PostgreSQL and Prisma.
-   Establish development scripts.
-   Add health-check endpoint.
-   Document local setup.

**Deliverable:** Frontend and backend run locally; database connection
works.

### Phase 2 --- Database and backend core

-   Design and migrate the schema.
-   Implement authentication and sessions.
-   Implement authorization and ownership checks.
-   Implement accounts and categories.
-   Implement transaction CRUD.
-   Implement transfers.
-   Implement savings goals and contributions.
-   Add validation and centralized error handling.
-   Add backend tests.

**Deliverable:** Core REST API with verified persistence and tests.

### Phase 3 --- Frontend core

-   Create design tokens and reusable components.
-   Build application layout and navigation.
-   Build authentication screens.
-   Build dashboard.
-   Build transaction management.
-   Build accounts and transfers.
-   Build savings goals.
-   Add loading, error, empty, and success states.
-   Verify responsive behavior.

**Deliverable:** Core frontend screens and user flows.

### Phase 4 --- Integration and analytics

-   Connect frontend to the API.
-   Integrate session handling.
-   Connect dashboard to real data.
-   Implement search, filtering, and pagination.
-   Implement analytics and charts.
-   Verify all financial calculations.
-   Add CSV and recurring features if time permits.

**Deliverable:** Integrated application with real persisted data.

### Phase 5 --- Quality assurance

-   Run automated tests.
-   Perform manual end-to-end checks.
-   Test security and ownership boundaries.
-   Test financial edge cases.
-   Fix responsive and accessibility issues.
-   Review error handling and performance.
-   Record test evidence and known limitations.

**Deliverable:** Tested release candidate.

### Phase 6 --- Deployment

-   Prepare production configuration.
-   Provision and migrate the production database.
-   Configure environment variables and secrets.
-   Deploy frontend and backend.
-   Configure HTTPS, CORS, and cookies.
-   Verify production authentication and core workflows.
-   Document deployment and recovery steps.

**Deliverable:** Verified public deployment.

### Phase 7 --- Academic submission

-   Complete technical report.
-   Create architecture and ER diagrams.
-   Complete API documentation.
-   Include testing evidence.
-   Capture genuine application screenshots.
-   Prepare references in the required academic style.
-   Record the demonstration.
-   Rehearse the live demonstration.

**Deliverable:** Complete academic submission package.

------------------------------------------------------------------------

## 13. Academic deliverables

The previous project planning notes indicate the following targets.
Verify them against the official assessment brief before treating them
as fixed requirements:

-   A working full-stack web application.
-   Source code and repository.
-   Technical report, previously estimated at 2,000--2,500 words.
-   Recorded demonstration, previously estimated at 5--10 minutes.
-   Live demonstration, previously estimated at 10--15 minutes.
-   Database and architecture documentation.
-   Testing evidence.
-   Deployment evidence.

### Suggested report structure

1.  Introduction.
2.  Problem statement and objectives.
3.  Requirements analysis.
4.  System design and architecture.
5.  Database design.
6.  Implementation.
7.  Security considerations.
8.  Testing and evaluation.
9.  Challenges and limitations.
10. Conclusion.
11. References.

The report must describe what was actually designed, implemented, and
tested. Do not claim unfinished features, unperformed tests, or
unverified deployment results.

### Demonstration outline

Recorded demonstration: 1. Introduce FINNOTE and its purpose. 2.
Register or log in. 3. Show the dashboard. 4. Create income and expense
records. 5. Manage accounts. 6. Demonstrate a transfer. 7. Show savings
goals. 8. Review analytics. 9. Briefly explain the architecture.

Live demonstration: - Authentication and protected routes. - CRUD
operations. - Database persistence. - Financial calculations. - API
integration. - Validation and error handling. - Responsive interface.

Adapt both demonstrations to the actual marking rubric.

------------------------------------------------------------------------

## 14. Instructions for Claude Code

Act as the lead software architect and full-stack developer for FINNOTE.

### Working rules

1.  Read this specification before making changes.
2.  Inspect the existing repository before coding.
3.  Do not overwrite or remove existing work without understanding it.
4.  Work incrementally, one phase at a time.
5.  Use TypeScript consistently.
6.  Keep frontend, backend, and database responsibilities separated.
7.  Implement real functionality rather than static visual placeholders.
8.  Do not hardcode dashboard statistics or financial results.
9.  Use safe monetary representations and calculations.
10. Enforce user ownership on every private resource.
11. Add validation on the server, not only in the browser.
12. Avoid unnecessary dependencies and paid services.
13. Keep documentation up to date.
14. Run relevant tests and builds before marking work complete.
15. Clearly distinguish completed, partially completed, and planned
    functionality.
16. Do not fabricate test results, screenshots, references, or
    deployment evidence.
17. If a requirement conflicts with the official assessment brief, flag
    the conflict and prioritize the brief.

### First task --- Do not code yet

Before implementing anything:

1.  Inspect the current working directory and repository.
2.  Identify existing files, frameworks, and dependencies.
3.  Check Git status and existing changes.
4.  Identify any existing implementation.
5.  Compare the current project with this specification.
6.  Review the official assessment brief if it is available in the
    repository.
7.  List missing requirements and technical risks.
8.  Propose the final architecture and folder structure.
9.  Create `PROJECT_STATUS.md` with current state, decisions, risks, and
    next steps.
10. Create a prioritized development checklist.

Then present the audit and proposed plan. Wait for approval before
starting Phase 1.

------------------------------------------------------------------------

## 15. Definition of done

The project is ready for submission only when:

-   Users can register, log in, and log out.
-   Private data is isolated by user.
-   Accounts can be managed.
-   Income and expense transactions support CRUD.
-   Transfers preserve financial integrity.
-   Savings goals and contributions work.
-   Dashboard values come from actual persisted data.
-   Analytics are accurate and clearly presented.
-   Implemented optional features work as documented.
-   The UI is responsive and accessible.
-   Validation and error handling are in place.
-   Tests have been executed and results documented.
-   Production deployment has been verified.
-   README and technical documentation are complete.
-   Academic deliverables match the official assessment brief.

**Final objective:** Deliver a professional, secure, fully functional,
and academically defensible personal finance management application that
demonstrates practical full-stack web development skills.
