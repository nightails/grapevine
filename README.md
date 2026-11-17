# 🍇 Grapevine

![Project Status](https://img.shields.io/badge/status-early%20development-orange)
![Go Coverage](https://img.shields.io/badge/coverage-3.7%25-red)

> [!WARNING]
> This project is in early development and is subject to frequent breaking changes. Use with caution.

Grapevine is a personal finance application. It includes a **Go terminal UI** (original) and a **Cloudflare Workers web app** (new). The web app provides a full REST API with authentication, account management, and transaction tracking, hosted on Cloudflare's edge network with D1 as the database.

## 🌐 Web App Quick Start

The web app runs on [Cloudflare Workers](https://workers.cloudflare.com/) with [D1](https://developers.cloudflare.com/d1/) database.

```bash
# Install dependencies
npm install

# Create a local D1 database
npx wrangler d1 create grapevine-db

# Run migrations
npx wrangler d1 execute grapevine-db --file=src/db/migrations/001_users.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/002_accounts.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/003_transactions.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/004_merchants.sql
npx wrangler d1 execute grapevine-db --file=src/db/migrations/005_sessions.sql

# Start local dev server
npx wrangler dev
```

Then open `http://localhost:8787` in your browser.

### Deploy to Production

```bash
# Create production D1 database
npx wrangler d1 create grapevine-db

# Update wrangler.toml with your database_id
npx wrangler deploy
```

See [docs/api.md](docs/api.md) for the full API documentation and [.junie/plans/cloudflare-webapp-pivot-plan.md](.junie/plans/cloudflare-webapp-pivot-plan.md) for the architecture plan.

## 🖥️ Terminal App (Original)

The original Go terminal UI prototype for local budget data.

The application expects its SQLite schema to exist before use. From the repository root, with the [Goose CLI](https://github.com/pressly/goose) installed, apply the migrations and start the app:

```bash
goose -dir database/migrations sqlite3 database/app.db up
go run .
```

The database path is the relative path `database/app.db`, resolved from the process's current working directory. The application opens and pings this database but does not apply migrations or create configuration files. A downloaded binary must also be run with a correctly initialized database at that relative path.

## 📖 Usage

The login screen has username and password fields, plus Login and Register actions. `Tab` / `Down` and `Shift+Tab` / `Up` cycle focus; `Enter` moves from a field to the next focus target or activates the selected action. Password input is masked. `Ctrl+C` quits.

After login or registration, the overview displays a welcome message and static Transactions and Account Balances labels. Pressing `a` opens a transaction placeholder; that screen currently has no transaction workflow. Registration can also proceed to the overview after a database insertion error, so reaching that screen does not guarantee that the user was saved.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### 🛠️ Development

#### 🌐 Web App

**Dependencies:**
- **[Node.js](https://nodejs.org/)**: version 18+
- **[Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)**: `npm install -g wrangler`

```bash
git clone https://github.com/Nightails/Grapevine.git
cd Grapevine
npm install
npx wrangler dev
```

#### 🧰 Terminal App (Go)

**Dependencies:**
- **[Go](https://go.dev/)**: version 1.27, as specified by `go.mod`
- **[Goose](https://github.com/pressly/goose)**: separate CLI for applying database migrations
- **[SQLC](https://sqlc.dev/)**: optional tool for regenerating type-safe Go query code
- **SQLite CLI**: needed by the test-data helper script; the application uses the `go-sqlite3` Go driver

```bash
git clone https://github.com/Nightails/Grapevine.git
cd Grapevine
go mod download
goose -dir database/migrations sqlite3 database/app.db up
go run .
```

#### 🧬 Generate SQL code

After changing SQL queries or the schema, regenerate the code in `internal/database` with:
```bash
sqlc generate
```

#### ✅ Tests

To run tests:
```bash
go test ./...
```

### 📜 Scripts

`scripts/manage_test_data.sh` provides `up` and `down` operations. **Both operations delete all rows from the transactions, accounts, merchants, and users tables** before completing; do not run this script against data you want to keep. The seeded password values are placeholders, not valid Argon2id hashes, so the sample users cannot authenticate through the app.

```bash
./scripts/manage_test_data.sh [up|down]
```

### 📚 Documentation

- [Architecture](docs/architecture.md)
- [Database](docs/database.md)
- [Environment variables](docs/environment_variables.md)
- [API Reference](docs/api.md)
- [Cloudflare Pivot Plan](.junie/plans/cloudflare-webapp-pivot-plan.md)

---

## 🏛️ License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
