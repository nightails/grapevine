# Environment Variables

The Grapevine application does not currently read environment variables for its database path or configuration. `main.go` uses the SQLite driver name `sqlite3` and the fixed relative database path `database/app.db`; the path is resolved from the process's current working directory. The app does not load the Goose variables below and does not apply migrations during startup.

The following variables configure the **Goose CLI**, when using Goose to manage migrations:

| Variable | Goose CLI purpose |
| :--- | :--- |
| `GOOSE_DRIVER` | Selects the migration database driver, such as `sqlite3`. |
| `GOOSE_DBSTRING` | Sets the database connection string or file path, such as `database/app.db`. |
| `GOOSE_MIGRATION_DIR` | Sets the directory containing migration files, such as `database/migrations`. |

For example, from the repository root:

```bash
export GOOSE_DRIVER=sqlite3
export GOOSE_DBSTRING=database/app.db
export GOOSE_MIGRATION_DIR=database/migrations
goose up
```

The explicit equivalent is:

```bash
goose -dir database/migrations sqlite3 database/app.db up
```

After migrations are applied, start the application from the repository root with `go run .`. Changing `GOOSE_DBSTRING` only changes which database Goose migrates; it does not change the path used by the application. Keep the two paths aligned if using a custom Goose database location.