# Database Documentation

Grapevine uses [Cloudflare D1](https://developers.cloudflare.com/d1/), a serverless SQL database built on SQLite running on Cloudflare's edge network. This document describes the database schema, relationships, TypeScript query models, and migration workflows.

## Tables

### `users`

Stores the single application owner used for data ownership. Authentication is handled by Cloudflare Access, not by a password stored in this table.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique UUID identifier for the owner (must match `OWNER_USER_ID`). |
| `created_at` | TEXT | NOT NULL | ISO 8601 timestamp of creation. |
| `updated_at` | TEXT | NOT NULL | ISO 8601 timestamp of last update. |
| `username` | TEXT | NOT NULL, UNIQUE | Display name for the owner. |
| `password` | TEXT | NOT NULL | Unused placeholder (`disabled`) for the single owner; password login is not implemented. |

The `006_single_user.sql` migration seeds one owner row and adds a `users_single_row` trigger that rejects inserts once a row exists.

### `accounts`

Stores financial accounts (e.g., checking, savings, credit card, cash) belonging to users.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique UUID identifier for the account. |
| `created_at` | TEXT | NOT NULL | ISO 8601 timestamp of creation. |
| `updated_at` | TEXT | NOT NULL | ISO 8601 timestamp of last update. |
| `name` | TEXT | NOT NULL | Account name (e.g., "Main Checking"). |
| `type` | TEXT | NOT NULL | Account type (`checking`, `savings`, `credit`, `cash`). |
| `balance` | INTEGER | NOT NULL | Balance stored in cents/smallest currency unit. |
| `currency` | TEXT | NOT NULL | ISO currency code (e.g., `USD`). |
| `user_id` | TEXT | NOT NULL, FOREIGN KEY | Owner ID referencing `users(id)`. |

### `transactions`

Stores financial transactions for user accounts.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique UUID identifier for the transaction. |
| `created_at` | TEXT | NOT NULL | ISO 8601 timestamp of record creation. |
| `updated_at` | TEXT | NOT NULL | ISO 8601 timestamp of last update. |
| `user_id` | TEXT | NOT NULL, FOREIGN KEY | Owner ID referencing `users(id)`. |
| `account_id` | TEXT | NOT NULL, FOREIGN KEY | Associated account ID referencing `accounts(id)`. |
| `merchant` | TEXT | NULL | Optional merchant description. |
| `amount` | INTEGER | NOT NULL, DEFAULT 0 | Non-negative amount in cents. Direction is determined by `type`. |
| `type` | TEXT | NOT NULL, DEFAULT 'expense', CHECK (`income` or `expense`) | Transaction direction: `income` is displayed as `+`, `expense` as `-`. Added by `007_transaction_type.sql`. |
| `currency` | TEXT | NOT NULL, DEFAULT 'USD' | Currency code. |
| `description` | TEXT | NOT NULL, DEFAULT '' | Brief transaction description. |
| `status` | TEXT | NOT NULL, DEFAULT 'pending' | Status (`pending`, `completed`, `cancelled`). |
| `date` | TEXT | NOT NULL, DEFAULT CURRENT_DATE | Transaction date (`YYYY-MM-DD`). |

The `007_transaction_type.sql` migration adds `type` and backfills existing rows from the sign of `amount` (`amount > 0` becomes `income`, `amount <= 0` becomes `expense`), then normalizes `amount` with `ABS(amount)` so all stored amounts are non-negative.

### `merchants`

Stores information about recurring merchants.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique UUID identifier for the merchant. |
| `created_at` | TEXT | NOT NULL | ISO 8601 timestamp of creation. |
| `updated_at` | TEXT | NOT NULL | ISO 8601 timestamp of last update. |
| `name` | TEXT | NOT NULL | Merchant name. |

### `sessions`

Legacy table from the previous cookie-session authentication implementation. It is no longer read or written by the application; Cloudflare Access handles authentication.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Session token UUID. |
| `user_id` | TEXT | NOT NULL, FOREIGN KEY | Authenticated user ID referencing `users(id)`. |
| `created_at` | TEXT | NOT NULL | ISO 8601 timestamp of session creation. |
| `expires_at` | TEXT | NOT NULL | ISO 8601 expiration timestamp (7 days from creation). |

## Relationships

- `accounts.user_id` references `users(id)` with `ON DELETE CASCADE`.
- `transactions.user_id` references `users(id)` with `ON DELETE CASCADE`.
- `transactions.account_id` references `accounts(id)` with `ON DELETE CASCADE`.
- `sessions.user_id` references `users(id)` with `ON DELETE CASCADE`.

## Migrations

Schema migrations are located in `src/db/migrations/`. Run all migrations in filename order with the migration script (`scripts/migrate.mjs`), which executes each SQL file through the project's existing Wrangler `d1 execute` command and stops at the first failure:

```bash
# Local development migrations (default)
npm run migrate

# Production migrations (remote)
npm run migrate:remote
```

The underlying script can also be invoked directly:

```bash
node scripts/migrate.mjs          # local
node scripts/migrate.mjs --remote # remote
node scripts/migrate.mjs --help   # usage
```

The script targets the `grapevine-db` D1 database, sorts `src/db/migrations/*.sql` lexicographically, and passes `--remote` to Wrangler only when requested. New migration files are therefore picked up automatically when added to `src/db/migrations/`.

To run ad-hoc SQL with the Cloudflare CLI, pass the database UUID rather than its name:

```bash
cf d1 query <DATABASE_ID> --sql "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"
```

If an owner row already exists, `006_single_user.sql` leaves it unchanged; set `OWNER_USER_ID` to that row's `id`.

## TypeScript Data Layer

Database access is encapsulated in `src/db/` using Cloudflare D1 prepared statements:

- `src/db/users.ts`: `UserQueries` class for user insertion and lookup.
- `src/db/accounts.ts`: `AccountQueries` class for account insertion, lookup, and deletion.
- `src/db/transactions.ts`: `TransactionQueries` class for transaction management and updates.
- `src/db/sessions.ts`: `SessionQueries` class for session insertion, lookup, and deletion.
- `src/db/models.ts`: Interface declarations for strongly typed entity models.
