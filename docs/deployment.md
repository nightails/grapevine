# Cloudflare Deployment

This guide covers deploying Grapevine to Cloudflare Workers with a production Cloudflare D1 database, Cloudflare Access authentication, and the Astro-built frontend served through the Workers assets binding.

## Deployment Overview

Grapevine is a single Cloudflare Worker with two supporting pieces configured in [`wrangler.toml`](../wrangler.toml):

| Component | Configuration | Purpose |
| :--- | :--- | :--- |
| Worker `grapevine` | `name = "grapevine"`, `main = "src/worker.ts"` | Runs the Hono API, validates Cloudflare Access JWTs, and redirects `/login` to `/`. |
| Static frontend | `[assets] directory = "./dist"` | Serves the static Astro build output from `dist/`. |
| Frontend build | `[build] command = "npx astro build"` | Builds the Astro site before Wrangler deploys the Worker (`npm run deploy`). |
| D1 database | `[[d1_databases]] binding = "DB"`, `database_name = "grapevine-db"` | Stores the single owner, accounts, transactions, merchants, and the legacy sessions table. |

The production database binding is exposed to the Worker as `env.DB`. Do **not** hardcode the production `database_id` in `wrangler.toml`; keep the placeholder committed and provide the real ID at deploy time through the `CLOUDFLARE_D1_DATABASE_ID` environment variable (see [2. Create the Production D1 Database](#2-create-the-production-d1-database)).

> **Cloudflare CLI (`cf`) and Wrangler**: Most commands in this guide use `cf`, Cloudflare's default CLI. The repository has both `wrangler.toml` and `cloudflare.config.ts`. Deploys currently use Wrangler (`npm run deploy`), because `cf build` and `cf deploy` can't build this Astro project yet. See [5. Build and Deploy](#5-build-and-deploy). Resource commands such as `cf d1`, `cf workers secrets`, `cf workers deployments`, and `cf observability` work regardless.

## Prerequisites

- A [Cloudflare account](https://dash.cloudflare.com/sign-up) with access to Cloudflare Workers, D1, and Zero Trust / Cloudflare Access.
- [Node.js](https://nodejs.org/) 18+ and npm.
- [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) for local development with a real Access JWT.
- Dependencies installed from the repository root:

  ```bash
  npm install
  ```

- [Cloudflare CLI](https://developers.cloudflare.com/cf/) (`cf`), installed globally:

  ```bash
  npm install --global cf@latest
  ```

  The package installs both `cf` and `cloudflare`; use `cloudflare` if another command named `cf` is on your `PATH`. The project also keeps Wrangler 4 as a dev dependency (`wrangler` `^4.177.0`), which deploys use for now.

## 1. Authenticate the Cloudflare CLI

Log in to the Cloudflare account that will own the Worker and D1 database:

```bash
cf auth login
```

Confirm the active account:

```bash
cf auth whoami
```

`cf` keeps its own credentials and does not reuse a Wrangler login.

For non-interactive use, such as scripts, set a Cloudflare API token with Workers and D1 permissions instead of using `cf auth login`:

```bash
export CLOUDFLARE_API_TOKEN="your-api-token"
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
```

## 2. Create the Production D1 Database

Create the remote database:

```bash
cf d1 create --name grapevine-db
```

`cf` resource commands identify a D1 database by its UUID rather than its name. If the database already exists, list your databases to find its ID:

```bash
cf d1 list
```

Do **not** write the returned `database_id` into `wrangler.toml`, because this repository is public. Keep the ID in a password manager or another private location, and export it as `CLOUDFLARE_D1_DATABASE_ID` when you need it (see [Injecting the database ID for manual commands](#injecting-the-database-id-for-manual-commands) below). Keep `wrangler.toml` on the placeholder value:

```toml
[[d1_databases]]
binding = "DB"
database_name = "grapevine-db"
database_id = "your-database-id-here"
```

The `binding` value (`DB`) must stay `DB` because the Worker reads `env.DB`. The commands in the next subsection replace the `database_id` placeholder only while they run, so the real production database ID is never committed to the repository.

### Injecting the database ID for manual commands

When running a local command that needs the production database ID, such as `npm run migrate:remote` or `npm run deploy`, wrap the command with `scripts/with-d1-database-id.mjs`. The script sets `database_id` in `wrangler.toml` from `CLOUDFLARE_D1_DATABASE_ID`, runs the command, and restores the committed placeholder when the command finishes, including when it fails or is interrupted with Ctrl+C:

```bash
export CLOUDFLARE_D1_DATABASE_ID="<database-id>"

# Remote migrations
node scripts/with-d1-database-id.mjs npm run migrate:remote

# Production deploy (also needs the Access values from step 4.3)
node scripts/with-d1-database-id.mjs node scripts/with-worker-vars.mjs npm run deploy
```

Run `git status` after the command finishes. `wrangler.toml` should not be listed as modified. Never commit `wrangler.toml` while it contains the real database ID.

## 3. Apply Remote Migrations

The schema migrations in `src/db/migrations/` must be applied to the **remote** D1 database. Without `--remote`, the migration script writes to the local development database instead.

Run all migration files in order with the remote migration script:

```bash
npm run migrate:remote
```

`npm run migrate:remote` runs `node scripts/migrate.mjs --remote`, which executes each `src/db/migrations/*.sql` file through the project's existing Wrangler dependency (`wrangler d1 execute grapevine-db --file=... --remote`) in filename order and stops at the first failure. To run the script directly, use `node scripts/migrate.mjs --remote` (or `npm run migrate -- --remote`). Without `--remote`, the script applies migrations to the local development database.

`006_single_user.sql` seeds the single owner row (`id = 11111111-1111-1111-1111-111111111111`, `username = owner`, password disabled) and creates the `users_single_row` trigger that prevents a second user from being inserted. If an owner row already exists, the insert is skipped; use that row's `id` as `OWNER_USER_ID`.

Verify the tables exist and inspect the owner without selecting the password column (replace `<DATABASE_ID>` with the ID from `cf d1 list`):

```bash
cf d1 query <DATABASE_ID> \
  --sql "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;"

cf d1 query <DATABASE_ID> \
  --sql "SELECT id, username, created_at FROM users;"
```

You should see `accounts`, `merchants`, `sessions`, `transactions`, and `users`. See [database.md](database.md) for the full schema and relationships.

> **Note:** Apply migrations in filename order because later migrations reference earlier tables with foreign keys. The migration files use `CREATE TABLE IF NOT EXISTS`, but new schema changes should always be added as a new numbered migration file rather than by editing an existing one.

## 4. Configure Cloudflare Access

Grapevine uses Cloudflare Access as its only authentication mechanism. The Worker validates the Access JWT and maps it to the single owner row in D1.

### 4.1 Create the Access application

Create a self-hosted Access application for the hostname that serves the Worker. In the Cloudflare dashboard:

1. Go to **Zero Trust** > **Access controls** > **Applications**.
2. Select **Create new application**, then select **Self-hosted and private**.
3. Select **Add public hostname**. In the **Domain** dropdown, select the zone and enter the hostname that serves the Worker, for example `grapevine.example.com` or `grapevine.<your-subdomain>.workers.dev`.
4. Under **Access policies**, create or select an **Allow** policy with **Include** > **Emails** > `you@example.com`. Access applications deny all requests by default, so without an Allow policy nobody can sign in. Do not add a Bypass policy.
5. Under identity providers, select the login methods to allow. **One-time PIN** (email code) is available without extra setup. To use Google or GitHub, add the provider first under **Integrations** > **Identity providers**.
6. (Optional) Turn on **Apply instant authentication** if you allow only one identity provider. Users are then sent straight to that provider's login.
7. Under **Session Duration**, choose how long a session lasts.
8. Select **Create**.

Access must protect every hostname that reaches the Worker. Grapevine is currently served only from its custom domain, with `workers_dev = false` in `wrangler.toml`, so only that hostname needs an Access application. The Worker rejects requests without a valid Access JWT, but unprotected hostnames still add unnecessary exposure.

> **Alternative:** To protect every hostname for one Worker (`workers.dev`, custom domains, and previews) without creating a hostname application, open **Workers & Pages** > **grapevine** > **Access** and select **Protect this Worker behind Access**. Access then creates the application for you. Use that application's AUD tag in step 4.2.

### 4.2 Get the AUD tag and team domain

1. In **Zero Trust** > **Access controls** > **Applications**, select **Edit** for the Grapevine application.
2. Open **Additional settings** and copy the **Application Audience (AUD) Tag**.
3. Note your **team domain**. In the Zero Trust dashboard, go to **Settings** to find it. It has the form `<team-name>.cloudflareaccess.com`. Use it in `ACCESS_TEAM_DOMAIN` with the `https://` prefix, for example `https://team-name.cloudflareaccess.com`.

Keep these values for the next step. The AUD tag stays the same unless you delete and recreate the Access application.

### 4.3 Set the Worker values in `wrangler.toml`

Grapevine reads these values from the `[vars]` block of `wrangler.toml` when it is deployed. The committed `wrangler.toml` keeps placeholder values. Set the real values in your shell, and `scripts/with-worker-vars.mjs` writes them into `[vars]` only while the command runs, then restores the placeholders:

| Environment variable | Example | Purpose |
| :--- | :--- | :--- |
| `ACCESS_TEAM_DOMAIN` | `https://team-name.cloudflareaccess.com` | JWT issuer and JWKS base URL. Include `https://`. |
| `ACCESS_AUD` | `your-access-application-aud` | Access application AUD tag from step 4.2. |
| `OWNER_EMAIL` | `you@example.com` | The only email allowed by the Worker. Must match the Access policy. |
| `OWNER_USER_ID` | `11111111-1111-1111-1111-111111111111` | The seeded `users.id` that owns all accounts and transactions. |

```bash
export ACCESS_TEAM_DOMAIN="https://team-name.cloudflareaccess.com"
export ACCESS_AUD="<aud-tag-from-step-4.2>"
export OWNER_EMAIL="you@example.com"
export OWNER_USER_ID="11111111-1111-1111-1111-111111111111"

export CLOUDFLARE_D1_DATABASE_ID="<database-id>"

node scripts/with-d1-database-id.mjs node scripts/with-worker-vars.mjs npm run deploy
```

The Worker does not exist until Section 5, so these values are used on the first deploy. The deploy command is shown in Section 5. Do not edit the `[vars]` block with real values, because they would be committed. If you prefer to store them as Worker secrets instead, see [Store Access values as secrets](#store-access-values-as-secrets-optional) in Section 5.

Local development uses the same values from `.dev.vars` (copied from `.dev.vars.example`). Local `.dev.vars` values are not uploaded to Cloudflare. See [environment_variables.md](environment_variables.md) for details.

> **Important:** There is no `PEPPER` requirement and no in-app registration or password login. Changing `OWNER_EMAIL` or `OWNER_USER_ID` changes which Access identity and database row the Worker accepts.

## 5. Build and Deploy

Deploy the Worker with Wrangler. Wrap the command with both scripts: the database script injects the D1 ID from step 2, and the variable script injects the Access values from step 4.3. If you store the Access values as Worker secrets instead, you only need the database script:

```bash
node scripts/with-d1-database-id.mjs node scripts/with-worker-vars.mjs npm run deploy
```

`npm run deploy` runs `astro build` to write the static frontend to `dist/`, then `wrangler deploy`, which uploads the Worker bundle together with the contents of `./dist` through the assets binding.

> **Note for future: switching the deploy to `cf`.** Deploys use Wrangler for now because `cf` can't build this project yet:
>
> - `cf build` delegates to `astro build`, which only builds the static site. It writes nothing to `.cloudflare/output/`, so `cf deploy` fails with "No Build Output found".
> - `cf` reads `cloudflare.config.ts`, but Wrangler reads `wrangler.toml`. The wrapper scripts edit `wrangler.toml`, so they don't affect `cf` commands. `cloudflare.config.ts` still has placeholder values.
>
> Before switching, verify with `cf docs search` and then:
>
> 1. Set up a Cloudflare Vite build (`@cloudflare/vite-plugin`) so `cf build` produces Worker build output.
> 2. Import the entrypoint with `with { type: "cf-worker" }` instead of a string path in `cloudflare.config.ts`.
> 3. Have `cloudflare.config.ts` read the D1 ID and Access values from `process.env`, or use the Worker secrets approach.
> 4. Replace the Wrangler deploy commands in this guide with `cf deploy`, and run `cf build` or `cf deploy --prebuilt` to check the output first.

### Store Access values as secrets (optional)

After the first deploy, the `grapevine` Worker exists and you can move the Access values out of `wrangler.toml` into Worker secrets:

```bash
cf workers secrets update ACCESS_TEAM_DOMAIN --worker grapevine
cf workers secrets update ACCESS_AUD --worker grapevine
cf workers secrets update OWNER_EMAIL --worker grapevine
cf workers secrets update OWNER_USER_ID --worker grapevine
```

In a terminal, `cf` prompts for the secret type and value. In CI or a script, pass `--type secret_text` and pipe the value through standard input:

```bash
echo "$ACCESS_TEAM_DOMAIN" | cf workers secrets update ACCESS_TEAM_DOMAIN --worker grapevine --type secret_text
```

If you use secrets, stop exporting the matching environment variables for `scripts/with-worker-vars.mjs`. Secrets set with `cf workers secrets update` are not stored in the repository. Do not put real values in `[vars]`.

### Automatic deploys (future)

Deployment is manual for now. Nothing deploys automatically when you push to GitHub. A future option is Cloudflare Workers Builds, which connects the repository to the Worker in the Cloudflare dashboard (**Workers & Pages** > your Worker > **Settings** > **Builds**) and deploys on each push. Before enabling it, configure the database ID and Access values as build variables in the dashboard, so that the committed placeholders are not deployed.

## 6. Verify the Deployment

List recent deployments:

```bash
cf workers deployments list --worker grapevine
```

Stream live Worker logs while testing:

```bash
cf observability tail --worker grapevine
```

`cf observability tail` streams from Workers Logs, so enable Workers Logs for the Worker first.

The Worker is available at its custom domain, which is set in `wrangler.toml`:

```text
https://grapevine.nightails.dev
```

`workers.dev` is disabled with `workers_dev = false`, so `https://grapevine.<your-subdomain>.workers.dev` does not respond.

### Local development with a real Access JWT (Option B)

`cf dev` runs locally without Cloudflare Access in front of it, so local API requests must include a real Access JWT:

```bash
# 1. Copy local configuration
cp .dev.vars.example .dev.vars
# Fill in ACCESS_TEAM_DOMAIN, ACCESS_AUD, OWNER_EMAIL, OWNER_USER_ID

# 2. Start the local Worker
cf dev

# 3. Obtain a real Access token for the deployed Access application
TOKEN=$(cloudflared access token -app=https://grapevine.example.com)

# 4. Call the local API with the JWT header
curl -H "Cf-Access-Jwt-Assertion: $TOKEN" http://localhost:8787/api/auth/me
```

The Worker fetches the team's JWKS from `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs` and validates the token locally.

### Production checks

```bash
# Without an Access session, a browser request is redirected by Cloudflare Access
curl -I https://grapevine.example.com/

# With a valid Access JWT, the current owner is returned
curl -H "Cf-Access-Jwt-Assertion: $TOKEN" \
  https://grapevine.example.com/api/auth/me
```

In production the Access policy runs before the Worker, so an unauthenticated request to `/api/accounts` is redirected to the Access login page instead of reaching the Worker's `401` response. To verify the Worker's own rejection behavior, test against local `cf dev` without the header:

```bash
curl -i http://localhost:8787/api/accounts
# HTTP/1.1 401 Unauthorized
```

Then open the site in a browser and smoke-test the flow: sign in through Cloudflare Access, confirm `/` shows the dashboard shell, confirm `/logout` shows the owner, and confirm the Sign out link redirects through Cloudflare Access logout.

## Optional: Custom Domain

The repository is already configured for `grapevine.nightails.dev`. To serve the Worker from a different domain, first create a self-hosted Access application for the new hostname (Section 4.1) and copy its AUD tag (Section 4.2). Then add the route to `wrangler.toml` as a top-level key, before any `[table]` header:

```toml
routes = [
  { pattern = "grapevine.example.com", custom_domain = true }
]
```

The domain must be on the same Cloudflare account, and a DNS record is created automatically for a custom domain. You can also add the domain in the dashboard under **Workers & Pages → grapevine → Settings → Domains & Routes** instead, which keeps it out of the repository.

Export the new AUD tag as `ACCESS_AUD`, then redeploy with both injection scripts:

```bash
export ACCESS_AUD="<new-aud-tag>"
node scripts/with-d1-database-id.mjs node scripts/with-worker-vars.mjs npm run deploy
```

Don't run `npm run deploy` on its own. It deploys the placeholder values.

If you stop using a domain, remove its route from `wrangler.toml` (or in the dashboard) and delete its Access application.

## Updating an Existing Deployment

- **Frontend or Worker code changes:** run the deploy command from Section 5, which wraps `npm run deploy` with both scripts. Running `npm run deploy` on its own would deploy the placeholder values.
- **Database schema changes:** add a new numbered SQL file to `src/db/migrations/`, apply all migrations to the remote database with `npm run migrate:remote` (the script runs each file in filename order and is safe to re-run because earlier migrations use `IF NOT EXISTS` and guard the owner seed), then deploy any code that depends on it.
- **Database binding changes:** update the value you export as `CLOUDFLARE_D1_DATABASE_ID` and redeploy. Do not hardcode the new ID in `wrangler.toml`.
- **Access configuration changes:** update the Access application in Zero Trust and, if the AUD tag or team domain changes, update the matching environment variable (`ACCESS_AUD` or `ACCESS_TEAM_DOMAIN`) and redeploy, or update the Worker secret with `cf workers secrets update <SECRET_NAME> --worker grapevine`.

## Local vs. Remote Reference

| Setting | Local development (`cf dev`) | Production |
| :--- | :--- | :--- |
| D1 target | Local development state in `.wrangler/state` | Remote D1 bound via `database_id` injected from the `CLOUDFLARE_D1_DATABASE_ID` environment variable while the command runs |
| Migrations | `npm run migrate` (`node scripts/migrate.mjs`, local) | `npm run migrate:remote` (`node scripts/migrate.mjs --remote`) |
| Authentication | Real Access JWT from `cloudflared access token` sent as `Cf-Access-Jwt-Assertion` | Cloudflare Access in front of the hostname, with JWT validation in the Worker |
| Configuration | `.dev.vars` copied from `.dev.vars.example` | Environment variables exported in your shell (`CLOUDFLARE_D1_DATABASE_ID` and the Access values), `cf auth login` credentials, and optional `cf workers secrets update <SECRET_NAME> --worker grapevine` |
| Frontend assets | `dist/` served by the local dev server | `dist/` uploaded to the Workers assets binding |
| URL | `http://localhost:8787` | Custom domain (`https://grapevine.nightails.dev`). `workers.dev` is disabled. |

## Troubleshooting

| Symptom | Likely cause | Fix |
| :--- | :--- | :--- |
| `Authentication error` / error code `10000` | `cf` is not logged in or the API token is invalid. | Run `cf auth login` or set a valid `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. |
| `Couldn't find a D1 DB with the name or binding 'DB'` or an invalid database error | The `CLOUDFLARE_D1_DATABASE_ID` environment variable is not set, is wrong, or belongs to another account. | Export `CLOUDFLARE_D1_DATABASE_ID` from `cf d1 list`, run the command through `scripts/with-d1-database-id.mjs`, and redeploy. |
| `cf build` or `cf deploy` fails with `No Build Output found` | `cf` delegates to `astro build`, which doesn't produce Worker output for this project. | Deploy with `npm run deploy` through the injection scripts, as described in Section 5. |
| Deploy succeeds but the site shows placeholder values, or `workers.dev` responds | The deploy ran without the injection scripts, or `wrangler.toml` lacks `workers_dev = false`. | Run `npm run deploy` only through `scripts/with-d1-database-id.mjs` and `scripts/with-worker-vars.mjs`, and check that `workers_dev = false` is set. |
| `D1_ERROR: no such table: users` (or another table) | Migrations were applied only to the local database, or were not run. | Run `npm run migrate:remote` as shown in step 3. |
| `sh: astro: command not found` or missing module errors | Dependencies are not installed, or Node.js is too old. | Use Node.js 18+ and run `npm install`. |
| Frontend returns 404 | `dist/` was not built or the assets directory does not match. | Run `npm run build` and confirm `[assets] directory = "./dist"` in `wrangler.toml`. |
| API returns `500 Server configuration error` | One of `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `OWNER_EMAIL`, or `OWNER_USER_ID` is missing. | Set all four in `.dev.vars` locally or in `wrangler.toml` / Worker secrets in production. |
| API returns `500 Server not initialized` | `OWNER_USER_ID` does not match a row in `users`. | Run `006_single_user.sql` or set `OWNER_USER_ID` to the existing owner row's `id`. |
| API returns `401 Unauthorized` | Missing or invalid `Cf-Access-Jwt-Assertion`; token expired; issuer/audience mismatch; or local request sent without a header. | Obtain a fresh token with `cloudflared access token -app=...` and verify `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. Check `cf observability tail --worker grapevine`. |
| API returns `403 Forbidden` | JWT email does not match `OWNER_EMAIL`. | Update `OWNER_EMAIL` or the Access policy so both refer to your email. |
| Browser repeatedly redirects to Access login | The Access policy does not allow the signed-in identity, or the Access application is configured for a different hostname. | Update the Access application domain and Allow policy. |
| Registration or login forms are missing | Expected: in-app login and registration were removed in favor of Cloudflare Access. | Sign in through Cloudflare Access instead. |

## Related Documentation

- [Architecture](architecture.md)
- [Database](database.md)
- [Environment Variables & Configuration](environment_variables.md)
- [API Reference](api.md)
