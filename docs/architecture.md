# Architecture

## Project scope

Grapevine is an early-stage, local SQLite-backed terminal UI written in Go. Its current end-to-end UI supports logging in or registering a user. The database schema and generated query layer cover more data than the UI currently uses: the overview is static, and the transaction screen is a placeholder rather than a budgeting workflow.

## Components

- `main.go` is the composition root. It opens the SQLite database, checks the connection with `Ping`, constructs `database.Queries`, creates the login model, and runs Bubble Tea in alternate-screen mode.
- `internal/tui` contains Bubble Tea models for login/registration, overview, and transaction screens, plus styles. The login model uses `internal/auth`; the overview and transaction models retain the shared `database.Queries` and `config.Config` references.
- `internal/auth` wraps Argon2id password hashing and verification. A failed hash comparison or invalid hash returns `false`.
- `internal/config` currently defines only an in-memory `Config` containing the current `database.User`. It does not read or write a configuration file.
- `database/migrations` defines the SQLite schema, and `database/queries` contains the SQL source for data operations. `sqlc.yaml` uses those directories to generate typed Go code in `internal/database`.

There is no network service or external application backend in the current startup path.

## Startup and screen flow

1. The process opens the `sqlite3` database at the relative path `database/app.db` and pings it. The path is resolved from the process working directory.
2. The application wraps the connection in sqlc's `database.Queries` and launches the login model.
3. Login looks up a user by username, then verifies the submitted password against the stored Argon2id hash. On success, the user is placed in the in-memory config and the overview model is displayed.
4. Registration hashes the password and attempts to insert a user with a generated UUID and timestamps. The current implementation logs a database insertion error but still switches to the overview, using the returned user value even if insertion failed.
5. The overview renders a welcome line and static Transactions and Account Balances labels. Pressing `a` switches to the transaction screen, which only renders the word `Transaction`. Both screens exit on `Ctrl+C`; the login screen also exits on `Ctrl+C`.

On the login form, `Tab`/`Down` and `Shift+Tab`/`Up` cycle focus, and `Enter` advances focus or activates the selected action. Username and password inputs have a 32-character input limit; password characters are masked.

## Persistence and data access

SQLite is the only persistence mechanism. The app opens the fixed relative path itself; it does not apply schema migrations. Apply `database/migrations` separately with Goose before relying on database operations. SQLite may create the database file when opening a path whose parent directory exists, but that does not create the tables.

The SQL files in `database/queries` are the source for sqlc-generated code. `database.New` wraps the `database/sql` connection, and generated methods are available for user, account, and transaction operations. The current TUI calls user lookup and insertion; the account and transaction operations are not wired into the visible screens.

Foreign-key relationships are declared in the migrations, but the application does not enable SQLite foreign-key enforcement through a pragma or connection option. Do not assume that declared constraints or cascades are enforced by the running app. See [Database](database.md) for the schema and migration details.

## Authentication and current limitations

Passwords entered through registration are hashed with Argon2id before storage; login checks the submitted password against that hash. The seeded test-data passwords are plain placeholder strings, not valid Argon2id hashes, and those users cannot log in through the normal flow.

The application has no file-backed user/session configuration, account management UI, transaction management UI, or populated overview. Registration does not surface hashing failures in the UI, and insertion failures do not stop the transition to the overview. Database open and ping errors terminate startup through `log.Fatalf`. The main function does not explicitly close the SQL connection.

The app and the test-data script both target `database/app.db` relative to the working directory. The script's `up` and `down` actions clear rows from all four data tables; avoid using it with data you need to preserve. See [Environment variables](environment_variables.md) for the distinction between Goose CLI variables and the app's fixed database path.