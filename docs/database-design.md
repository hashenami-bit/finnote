# FINNOTE database design

Database: PostgreSQL. Access: Prisma (schema in `server/prisma/schema.prisma`, SQL in `server/prisma/migrations/`).

## 1. ER diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "has"
    USERS ||--o{ ACCOUNTS : "owns"
    USERS |o--o{ CATEGORIES : "owns (NULL = built-in)"
    USERS ||--o{ TRANSACTIONS : "owns"
    USERS ||--o{ TRANSFERS : "owns"
    USERS ||--o{ SAVINGS_GOALS : "owns"
    USERS ||--o{ BUDGETS : "owns"
    USERS ||--o{ RECURRING_TRANSACTIONS : "owns"
    ACCOUNTS ||--o{ TRANSACTIONS : "holds"
    ACCOUNTS ||--o{ TRANSFERS : "source"
    ACCOUNTS ||--o{ TRANSFERS : "destination"
    ACCOUNTS ||--o{ RECURRING_TRANSACTIONS : "used by"
    CATEGORIES |o--o{ TRANSACTIONS : "classifies"
    CATEGORIES ||--o{ BUDGETS : "limited by"
    CATEGORIES |o--o{ RECURRING_TRANSACTIONS : "classifies"
    RECURRING_TRANSACTIONS |o--o{ TRANSACTIONS : "creates"
    SAVINGS_GOALS ||--o{ SAVINGS_CONTRIBUTIONS : "has"

    USERS {
        uuid id PK
        varchar email UK
        text password_hash
        enum theme
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        char64 token_hash UK
        timestamptz expires_at
    }
    ACCOUNTS {
        uuid id PK
        uuid user_id FK
        varchar name "unique per user"
        enum account_type
        char3 currency "UZS"
        numeric opening_balance
    }
    CATEGORIES {
        uuid id PK
        uuid user_id FK "nullable"
        varchar name
        enum type
    }
    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        uuid account_id FK
        uuid category_id FK "nullable"
        uuid recurring_id FK "nullable"
        numeric amount
        enum type
        date transaction_date
    }
    TRANSFERS {
        uuid id PK
        uuid user_id FK
        uuid source_account_id FK
        uuid destination_account_id FK
        numeric amount
        date transfer_date
    }
    SAVINGS_GOALS {
        uuid id PK
        uuid user_id FK
        numeric target_amount
        enum status
    }
    SAVINGS_CONTRIBUTIONS {
        uuid id PK
        uuid goal_id FK
        numeric amount
        date contribution_date
    }
    BUDGETS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        date month "first day"
        numeric limit_amount
    }
    RECURRING_TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        uuid account_id FK
        uuid category_id FK "nullable"
        numeric amount
        enum frequency
        date next_execution_date
    }
```

How to read it: `||--o{` means "exactly one on the left, zero or many on the right". `|o` means "zero or one".

## 2. Tables

Types: `uuid` = random unique id. `numeric(14,2)` = exact decimal, 12 digits before and 2 after the point. `timestamptz` = date and time with time zone. `date` = calendar date only. Every `created_at`/`updated_at` is `timestamptz` (`created_at` defaults to now).

Enums: `Theme` (light, dark, system), `AccountType` (CASH, BANK, CARD, SAVINGS, OTHER), `TransactionType` (INCOME, EXPENSE), `GoalStatus` (ACTIVE, COMPLETED, ARCHIVED), `Frequency` (WEEKLY, MONTHLY, YEARLY).

### users
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK, default random |
| name | varchar(80) | not null |
| email | varchar(254) | not null, unique |
| password_hash | text | not null (Argon2id hash, never the password) |
| theme | Theme | not null, default `system` |
| created_at, updated_at | timestamptz | not null |

### sessions
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| token_hash | char(64) | not null, unique (keyed hash of the cookie token) |
| expires_at | timestamptz | not null |
| created_at, last_seen_at | timestamptz | not null |

### accounts
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| name | varchar(60) | not null, not blank, unique with user_id |
| account_type | AccountType | not null |
| currency | char(3) | not null, default `UZS`, must be `UZS` |
| opening_balance | numeric(14,2) | not null, default 0, at least 0 |
| created_at, updated_at | timestamptz | not null |

### categories
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, **nullable** (NULL = built-in, shared, read-only) |
| name | varchar(40) | not null |
| type | TransactionType | not null |
| created_at | timestamptz | not null |

Unique: (user_id, name, type), plus a partial unique index on (name, type) where user_id is NULL.

### transactions
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| account_id | uuid | FK to accounts, not null |
| category_id | uuid | FK to categories, nullable |
| title | varchar(120) | not null, not blank |
| amount | numeric(14,2) | not null, greater than 0 |
| type | TransactionType | not null |
| description | varchar(500) | nullable |
| transaction_date | date | not null |
| recurring_id | uuid | FK to recurring_transactions, nullable |
| created_at, updated_at | timestamptz | not null |

Unique: (recurring_id, transaction_date).

### transfers
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| source_account_id | uuid | FK to accounts, not null |
| destination_account_id | uuid | FK to accounts, not null, different from source |
| amount | numeric(14,2) | not null, greater than 0 |
| description | varchar(300) | nullable |
| transfer_date | date | not null |
| created_at | timestamptz | not null |

### savings_goals
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| name | varchar(80) | not null |
| target_amount | numeric(14,2) | not null, greater than 0 |
| target_date | date | nullable |
| description | varchar(500) | nullable |
| status | GoalStatus | not null, default ACTIVE |
| created_at, updated_at | timestamptz | not null |

### savings_contributions
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| goal_id | uuid | FK to savings_goals, not null |
| amount | numeric(14,2) | not null, greater than 0 |
| contribution_date | date | not null |
| description | varchar(300) | nullable |
| created_at | timestamptz | not null |

### budgets
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| category_id | uuid | FK to categories, not null |
| month | date | not null, must be the 1st day of a month |
| limit_amount | numeric(14,2) | not null, greater than 0 |
| created_at, updated_at | timestamptz | not null |

Unique: (user_id, category_id, month), so only one budget per category per month.

### recurring_transactions
| Column | Type | Constraints |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | FK to users, not null |
| account_id | uuid | FK to accounts, not null |
| category_id | uuid | FK to categories, nullable |
| title | varchar(120) | not null |
| amount | numeric(14,2) | not null, greater than 0 |
| type | TransactionType | not null |
| frequency | Frequency | not null |
| start_date | date | not null |
| end_date | date | nullable, not before start_date |
| next_execution_date | date | not null |
| is_active | boolean | not null, default true |
| created_at, updated_at | timestamptz | not null |

## 3. CHECK constraints (hand-written in the migration)

The API validates input first, but the database is the last safety net, so wrong data cannot get in even through a bug.

| Table | Rule | Why |
|---|---|---|
| accounts | `currency = 'UZS'` | v1 supports one currency, so no invented exchange rates |
| accounts | `opening_balance >= 0` | an account does not start in debt |
| accounts | name not blank | no empty names |
| transactions | `amount > 0` | the direction comes from `type`, never from a minus sign |
| transactions | title not blank | no empty titles |
| transfers | `amount > 0` | same reason |
| transfers | `source_account_id <> destination_account_id` | moving money to the same account makes no sense |
| savings_goals | `target_amount > 0` | a goal needs a target |
| savings_contributions | `amount > 0` | same reason |
| budgets | `limit_amount > 0` | a limit of zero is meaningless |
| budgets | `EXTRACT(DAY FROM month) = 1` | one fixed value per month, so the unique key works |
| recurring_transactions | `amount > 0` | same reason |
| recurring_transactions | `end_date IS NULL OR end_date >= start_date` | a rule cannot end before it starts |

## 4. Indexes and why

| Index | Why |
|---|---|
| users(email) unique | login lookup, no double accounts |
| sessions(token_hash) unique | every request finds its session by this |
| sessions(user_id), sessions(expires_at) | list or delete a user's sessions, clean expired ones |
| accounts(user_id, name) unique | no two accounts with the same name per user |
| categories(user_id) | list own categories |
| categories(user_id, name, type) unique | no duplicate own categories |
| categories(name, type) unique, only where user_id is NULL | PostgreSQL treats NULLs as different, so this stops duplicate built-in categories |
| transactions(user_id, transaction_date DESC) | the main list, filters by date range, newest first |
| transactions(account_id) | balance per account |
| transactions(user_id, category_id) | category analytics and budgets |
| transactions(recurring_id, transaction_date) unique | a rule can never post twice for the same date |
| transfers(user_id, transfer_date DESC) | transfer list |
| transfers(source_account_id), transfers(destination_account_id) | balance per account |
| savings_goals(user_id) | list goals |
| savings_contributions(goal_id) | sum and list contributions |
| budgets(user_id, category_id, month) unique | one budget per category and month |
| recurring_transactions(user_id, next_execution_date) | find the rules that are due |

## 5. Delete behaviour

| Relation | On delete | Why |
|---|---|---|
| user to sessions, accounts, categories, transactions, transfers, goals, budgets, recurring | CASCADE | deleting a user must remove all their data |
| goal to contributions | CASCADE | contributions have no meaning without the goal |
| category to budgets | CASCADE | a budget for a deleted category is useless |
| account to recurring rules | CASCADE | a rule needs its account |
| transaction to account | **RESTRICT** | money history must not disappear by accident. The API answers 409 and asks the user to move or delete the transactions first |
| transfer to source or destination account | **RESTRICT** | same reason |
| transaction to category | SET NULL | deleting a category keeps the transaction, just uncategorised |
| recurring rule to category | SET NULL | same |
| transaction to recurring rule | SET NULL | deleting a rule keeps the transactions it created |

## 6. How balances work

Balances are **not stored**. They are calculated by one SQL query (`server/src/services/balance.service.ts`):

```
balance = opening_balance
        + sum(INCOME transactions)
        - sum(EXPENSE transactions)
        + sum(transfers in)
        - sum(transfers out)
```

Because nothing is copied, a balance can never be out of date after an edit or a delete. Transfers are in their own table, so they never count as income or expense. A transfer runs in one database transaction: it locks both account rows (`SELECT ... FOR UPDATE`, in id order to avoid deadlocks), calculates the source balance, and saves only if there is enough money. This stops two parallel requests from overdrawing an account.

## 7. Normalisation (3NF)

- Every table has one primary key and every column describes that key only (no repeating groups, no column depends on another non-key column).
- Names such as account name and category name are stored once and referenced by id. A transaction stores `account_id`, not the account name.
- Balance and goal progress are derived values. Storing them would break 3NF (they depend on other rows) and could go wrong. They are calculated when needed.
- Contributions are in their own table (one goal has many contributions) instead of a list in the goal row.
- Built-in categories are rows with `user_id = NULL`. Every user can use the same rows, so they are not copied per user. Own categories have the user id. The rule "built-in or mine" is `user_id IS NULL OR user_id = me`.
- Exception on purpose: `transactions.user_id` repeats what can be found through the account. It makes the ownership check and the main index fast, and the API always checks that the account belongs to the same user.

## 8. SQL injection protection

- Normal queries use Prisma. Prisma sends values as separate parameters, never inside the SQL text.
- Raw SQL (balances, analytics, budgets, row locks) uses `prisma.$queryRaw` as a **tagged template**: `` $queryRaw`... WHERE user_id = ${userId}::uuid` ``. Each `${...}` becomes a numbered parameter (`$1`, `$2`). Lists use `Prisma.join`, and optional parts use `Prisma.sql` fragments.
- `$queryRawUnsafe` and `$executeRawUnsafe` are never used. The code can be checked with: `grep -rn "Unsafe" server/src` (it finds nothing).
- Input is also checked with Zod schemas (types, lengths, formats) before it reaches the database, and ids must be valid UUIDs.
