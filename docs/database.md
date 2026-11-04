# Database Documentation

Grapevine uses SQLite. This document describes the schema in `database/migrations`, the query sources in `database/queries`, and how the application connects to the database. The application expects migrations to be applied separately; it does not migrate the schema at startup.

## Tables

### `users`

Stores information about the users of the application.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique identifier for the user. |
| `created_at` | TEXT | NOT NULL | Timestamp when the user was created. |
| `updated_at` | TEXT | NOT NULL | Timestamp when the user was last updated. |
| `username` | TEXT | NOT NULL, UNIQUE | User's unique login name. |
| `password` | TEXT | NOT NULL, DEFAULT `'empty'` | Password hash. Registration stores an Argon2id hash; the schema default itself is not a valid login hash. |

### `accounts`

Stores financial accounts (e.g., checking, savings) belonging to users.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique identifier for the account. |
| `created_at` | TEXT | NOT NULL | Timestamp when the account was created. |
| `updated_at` | TEXT | NOT NULL | Timestamp when the account was last updated. |
| `name` | TEXT | NOT NULL | The name of the account. |
| `type` | TEXT | NOT NULL | The type of account (e.g., credit, debit). |
| `balance` | INTEGER | NOT NULL | Account balance as an integer. |
| `currency` | TEXT | NOT NULL | Currency code (e.g., USD). |
| `user_id` | TEXT | NOT NULL, FOREIGN KEY | Reference to the `users` table. |

`accounts.user_id` references `users.id` with `ON DELETE CASCADE` in the migration DDL.

### `transactions`

Stores financial transactions for users.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique identifier for the transaction. |
| `created_at` | TEXT | NOT NULL | Timestamp when the transaction record was created. |
| `updated_at` | TEXT | NOT NULL | Timestamp when the transaction record was last updated. |
| `user_id` | TEXT | NOT NULL, FOREIGN KEY | Reference to the `users` table. |
| `account_id` | TEXT | NOT NULL, FOREIGN KEY | Reference to the `accounts` table. |
| `merchant` | TEXT | NULL | Optional merchant name/value; it is not a foreign key to `merchants`. |
| `amount` | INTEGER | NOT NULL, DEFAULT 0 | The transaction amount in the smallest currency unit. |
| `currency` | TEXT | NOT NULL, DEFAULT 'USD' | Currency of the transaction. |
| `description` | TEXT | NOT NULL, DEFAULT '' | A brief description of the transaction. |
| `status` | TEXT | NOT NULL, DEFAULT 'pending' | Status of the transaction (e.g., pending, completed). |
| `date` | TEXT | NOT NULL, DEFAULT CURRENT_DATE | The date of the transaction. |

### `merchants`

Stores information about merchants involved in transactions.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | TEXT | PRIMARY KEY | Unique identifier for the merchant. |
| `created_at` | TEXT | NOT NULL | Timestamp when the merchant was created. |
| `updated_at` | TEXT | NOT NULL | Timestamp when the merchant was last updated. |
| `name` | TEXT | NOT NULL | The name of the merchant. |

## Relationships

- `accounts.user_id` references `users.id` with `ON DELETE CASCADE`.
- `transactions.user_id` references `users.id` with `ON DELETE CASCADE`.
- `transactions.account_id` references `accounts.id` with `ON DELETE CASCADE`.

The `transactions.merchant` column is nullable text and is not linked to the `merchants` table. The DDL also has no composite constraint that verifies a transaction's `user_id` matches the owner of its `account_id`.

## Migrations and query code

Migrations `001_users.sql` through `004_merchants.sql` are Goose migrations. Apply them from the repository root before using the app, for example:

```bash
goose -dir database/migrations sqlite3 database/app.db up
```

The application opens `database/app.db` relative to its working directory and checks the connection, but does not execute migrations. The path is not selected by application environment variables; see [Environment variables](environment_variables.md).

Queries in `database/queries` are the source for generated methods in `internal/database`; `sqlc.yaml` points sqlc at the migrations and query directories. The current query set provides user insertion/lookups/updates/deletes, account insertion/deletion, and transaction insertion/lookups/updates/deletes. The TUI currently uses only user lookup and insertion.

## Foreign-key enforcement

The migrations declare foreign keys and cascading deletes, but SQLite foreign-key enforcement is connection-specific. The application does not issue `PRAGMA foreign_keys = ON` or set a driver option to enable enforcement. Therefore, the declarations describe the schema but should not be treated as guarantees that the running app enforces references or cascades.

## Test data warning

`scripts/manage_test_data.sh` targets `./database/app.db`. Both `up` and `down` first delete all rows in `transactions`, `accounts`, `merchants`, and `users`; `up` then inserts the sample rows from `database/tests/test_data.sql`. This is destructive and can erase real data if pointed at a database you care about. The sample user passwords (`hashed_pass_1` and `hashed_pass_2`) are placeholders, not valid Argon2id password hashes, so they cannot be used to log in through the application.
