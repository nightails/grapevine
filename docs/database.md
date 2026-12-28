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
| `amount` | INTEGER | NOT NULL, DEFAULT 0 | Amount in cents (positive for income/credit, negative for expenses). |
| `currency` | TEXT | NOT NULL, DEFAULT 'USD' | Currency code. |
| `description` | TEXT | NOT NULL, DEFAULT '' | Brief transaction description. |
| `status` | TEXT | NOT NULL, DEFAULT 'pending' | Status (`pending`, `completed`, `cancelled`). |
| `date` | TEXT | NOT NULL, DEFAULT CURRENT_DATE | Transaction date (`YYYY-MM-DD`). |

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

Schema migrations are located in `src/db/migrations/` and executed sequentially using Wrangler:

```bash
# Local development migrations
npx wrangler d1 execute grapevine-db --file=src/db/migrations/001_users.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/002_accounts.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/003_transactions.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/004_merchants.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/005_sessions.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/006_single_user.sql

# Production migrations (remote)
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/001_users.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/002_accounts.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/003_transactions.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/004_merchants.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/005_sessions.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/006_single_user.sql
```

If an owner row already exists, `006_single_user.sql` leaves it unchanged; set `OWNER_USER_ID` to that row's `id`.

## TypeScript Data Layer

Database access is encapsulated in `src/db/` using Cloudflare D1 prepared statements:

- `src/db/users.ts`: `UserQueries` class for user insertion and lookup.
- `src/db/accounts.ts`: `AccountQueries` class for account insertion, lookup, and deletion.
- `src/db/transactions.ts`: `TransactionQueries` class for transaction management and updates.
- `src/db/sessions.ts`: `SessionQueries` class for session insertion, lookup, and deletion.
- `src/db/models.ts`: Interface declarations for strongly typed entity models.
