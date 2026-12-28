# Cloudflare Deployment

This guide covers deploying Grapevine to Cloudflare Workers with a production Cloudflare D1 database and the Astro-built frontend served through the Workers assets binding.

## Deployment Overview

Grapevine is a single Cloudflare Worker with two supporting pieces configured in [`wrangler.toml`](../wrangler.toml):

| Component | Configuration | Purpose |
| :--- | :--- | :--- |
| Worker `grapevine` | `name = "grapevine"`, `main = "src/worker.ts"` | Runs the Hono API and redirects `/` to `/login`. |
| Static frontend | `[assets] directory = "./dist"` | Serves the static Astro build output from `dist/`. |
| Frontend build | `[build] command = "npx astro build"` | Builds the Astro site before Wrangler runs or deploys the Worker. |
| D1 database | `[[d1_databases]] binding = "DB"`, `database_name = "grapevine-db"` | Stores users, accounts, transactions, merchants, and sessions. |

The production database binding is exposed to the Worker as `env.DB`. The `database_id` in `wrangler.toml` must be replaced with the ID of the production D1 database before deploying.

## Prerequisites

- A [Cloudflare account](https://dash.cloudflare.com/sign-up) with access to Cloudflare Workers and D1.
- [Node.js](https://nodejs.org/) 18+ and npm.
- Dependencies installed from the repository root:

  ```bash
  npm install
  ```

- Wrangler 4 is installed as a project dev dependency (`wrangler` `^4.115.0`), so the commands below use `npx wrangler` and `npm run` scripts.

## 1. Authenticate Wrangler

Log in to the Cloudflare account that will own the Worker and D1 database:

```bash
npx wrangler login
```

Confirm the active account:

```bash
npx wrangler whoami
```

For non-interactive environments such as CI, set a Cloudflare API token with Workers and D1 permissions instead of using `wrangler login`:

```bash
export CLOUDFLARE_API_TOKEN="your-api-token"
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
```

## 2. Create the Production D1 Database

Create the remote database:

```bash
npx wrangler d1 create grapevine-db
```

If the database already exists, list your databases to find its ID:

```bash
npx wrangler d1 list
```

Update the `[[d1_databases]]` section of `wrangler.toml` with the returned `database_id`, replacing the placeholder:

```toml
[[d1_databases]]
binding = "DB"
database_name = "grapevine-db"
database_id = "your-actual-database-id"
```

The `binding` value (`DB`) must stay `DB` because the Worker reads `env.DB`.

## 3. Apply Remote Migrations

The schema migrations in `src/db/migrations/` must be applied to the **remote** D1 database. Without `--remote`, Wrangler writes to the local development database instead.

Run the migration files in order:

```bash
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/001_users.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/002_accounts.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/003_transactions.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/004_merchants.sql
npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/005_sessions.sql
```

Verify the tables exist in the remote database:

```bash
npx wrangler d1 execute grapevine-db --remote \
  --command="SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"
```

You should see `accounts`, `merchants`, `sessions`, `transactions`, and `users`. See [database.md](database.md) for the full schema and relationships.

> **Note:** Apply migrations in filename order because later migrations reference earlier tables with foreign keys. The migration files use `CREATE TABLE IF NOT EXISTS`, but new schema changes should always be added as a new numbered migration file rather than by editing an existing one.

## 4. Configure Production Secrets

Production secrets are stored by Cloudflare and are not written to `wrangler.toml` or `.dev.vars`:

```bash
npx wrangler secret put PEPPER
```

Enter a strong random value when prompted. For example, generate one with:

```bash
openssl rand -base64 32
```

Confirm the secret is registered:

```bash
npx wrangler secret list
```

Local development secrets live in `.dev.vars` (see `.dev.vars.example`) and are separate from production secrets. See [environment_variables.md](environment_variables.md) for details.

> **Important:** `PEPPER` is required at runtime. The Worker reads it from `env.PEPPER` and passes it to `hashPassword` and `verifyPassword` in `src/services/auth.service.ts`. If it is missing or empty, `/api/auth/register` and `/api/auth/login` return `500`. Changing the pepper after users exist will invalidate their existing password hashes. Keep the same value for the lifetime of the database, or plan a password reset/migration.

## 5. Build and Deploy

Build the Astro frontend and deploy the Worker:

```bash
npm run deploy
```

`npm run deploy` runs `astro build && wrangler deploy`. Astro writes the static frontend to `dist/` (configured in `astro.config.mjs`), and Wrangler uploads the Worker bundle together with the contents of `./dist` through the assets binding.

To deploy without the extra explicit build step, `npx wrangler deploy` also runs the configured `[build]` command (`npx astro build`).

## 6. Verify the Deployment

List recent deployments:

```bash
npx wrangler deployments list
```

Stream live Worker logs while testing:

```bash
npx wrangler tail
```

By default the Worker is available at:

```text
https://grapevine.<your-subdomain>.workers.dev
```

Check the main routes:

```bash
# Should redirect (302) to /login
curl -I https://grapevine.<your-subdomain>.workers.dev/

# Should serve the login page (200)
curl -I https://grapevine.<your-subdomain>.workers.dev/login

# Protected API route without a session cookie should return 401
curl -i https://grapevine.<your-subdomain>.workers.dev/api/accounts
```

Then open the site in a browser and smoke-test the full flow: register a user, log in, create an account, and create a transaction. Session cookies are set with `Secure`, so production use must be over HTTPS.

## Optional: Custom Domain

To serve the Worker from your own domain, add a custom domain in the Cloudflare dashboard under **Workers & Pages → grapevine → Settings → Domains & Routes**, or add a route to `wrangler.toml`:

```toml
routes = [
  { pattern = "grapevine.example.com", custom_domain = true }
]
```

The domain must be on the same Cloudflare account, and a DNS record is created automatically for a custom domain. Redeploy after changing `wrangler.toml`:

```bash
npm run deploy
```

## Updating an Existing Deployment

- **Frontend or Worker code changes:** run `npm run deploy` again.
- **Database schema changes:** add a new numbered SQL file to `src/db/migrations/`, apply it to the remote database with `npx wrangler d1 execute grapevine-db --remote --file=src/db/migrations/<file>.sql`, then deploy any code that depends on it.
- **Secret changes:** run `npx wrangler secret put PEPPER` again. Changing the pepper invalidates existing password hashes, so only rotate it with a planned password reset/migration.

## Local vs. Remote Reference

| Setting | Local development (`npx wrangler dev`) | Production |
| :--- | :--- | :--- |
| D1 target | Local Wrangler state in `.wrangler/state` | Remote D1 bound via `database_id` in `wrangler.toml` |
| Migrations | `npx wrangler d1 execute grapevine-db --file=...` (no `--remote`) | `npx wrangler d1 execute grapevine-db --remote --file=...` |
| Secrets | `.dev.vars` copied from `.dev.vars.example` | `npx wrangler secret put PEPPER` |
| Frontend assets | `dist/` served by Wrangler dev server | `dist/` uploaded to the Workers assets binding |
| URL | `http://localhost:8787` | `https://grapevine.<your-subdomain>.workers.dev` or custom domain |

## Troubleshooting

| Symptom | Likely cause | Fix |
| :--- | :--- | :--- |
| `Authentication error` / error code `10000` | Wrangler is not logged in or the API token is invalid. | Run `npx wrangler login` or set a valid `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. |
| `Couldn't find a D1 DB with the name or binding 'DB'` or an invalid database error | `database_id` in `wrangler.toml` is still the placeholder or belongs to another account. | Copy the ID from `npx wrangler d1 list` into `wrangler.toml` and redeploy. |
| `D1_ERROR: no such table: users` (or another table) | Migrations were applied only to the local database, or were not run. | Run all migration files with `--remote` as shown in step 3. |
| `sh: astro: command not found` or missing module errors | Dependencies are not installed, or Node.js is too old. | Use Node.js 18+ and run `npm install`. |
| Frontend returns 404 | `dist/` was not built or the assets directory does not match. | Run `npm run build` and confirm `[assets] directory = "./dist"` in `wrangler.toml`. |
| Logging in does not persist or returns 401 | Cookies are `Secure` and the site is being accessed over plain HTTP, or the session row is missing. | Use the HTTPS `workers.dev` URL or a custom domain, and verify the `sessions` table exists in remote D1. |
| Registration or login returns `500` | `PEPPER` is missing or empty in the runtime environment. | Set it in `.dev.vars` locally or with `npx wrangler secret put PEPPER` in production, then retry. Check logs with `npx wrangler tail`. |

## Related Documentation

- [Architecture](architecture.md)
- [Database](database.md)
- [Environment Variables & Configuration](environment_variables.md)
- [API Reference](api.md)
