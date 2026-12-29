# Environment Variables & Configuration

Grapevine is configured using Cloudflare Workers bindings and environment variables. Authentication is handled by Cloudflare Access, so the Worker needs the Access team domain, application audience, and owner identity.

> **Note:** The repository has both `wrangler.toml` and `cloudflare.config.ts`. Deploys currently use Wrangler, which reads `wrangler.toml`. `cf build` and `cf deploy` don't build this project yet, and they read `cloudflare.config.ts`, so changes to `wrangler.toml` don't affect them. See the note in [deployment.md](deployment.md#5-build-and-deploy).

## Local Development Configuration

For local development with the Cloudflare CLI (`cf`), environment variables are defined in `.dev.vars` at the repository root. A template is provided in `.dev.vars.example`:

```bash
# Copy example file
cp .dev.vars.example .dev.vars
```

### Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `ACCESS_TEAM_DOMAIN` | Yes | Cloudflare Access team domain, for example `https://your-team.cloudflareaccess.com`. Used as the JWT issuer and JWKS base URL. |
| `ACCESS_AUD` | Yes | Application Audience (AUD) tag of the Cloudflare Access application protecting Grapevine. |
| `OWNER_EMAIL` | Yes | Email address of the single allowed owner. The verified Access JWT `email` claim must match this value. |
| `OWNER_USER_ID` | Yes | UUID of the single seeded row in `users`. Must match the ID in `src/db/migrations/006_single_user.sql` (or the existing user row). |

Example `.dev.vars`:

```bash
ACCESS_TEAM_DOMAIN=https://your-team.cloudflareaccess.com
ACCESS_AUD=your-access-application-aud
OWNER_EMAIL=you@example.com
OWNER_USER_ID=11111111-1111-1111-1111-111111111111
```

Local development uses a real Cloudflare Access JWT (Option B). Obtain one with:

```bash
cloudflared access token -app=https://grapevine.example.com
```

and send it as the `Cf-Access-Jwt-Assertion` header:

```bash
curl -H "Cf-Access-Jwt-Assertion: $(cloudflared access token -app=https://grapevine.example.com)" \
  http://localhost:8787/api/auth/me
```

## Worker Build & Static Assets (`wrangler.toml`)

The `wrangler.toml` configuration builds the Astro site and serves its generated static files alongside the Worker:

```toml
name = "grapevine"
main = "src/worker.ts"
compatibility_date = "2024-11-16"
workers_dev = false
routes = [
  { pattern = "grapevine.nightails.dev", custom_domain = true }
]

[build]
command = "npx astro build"
watch_dir = ["src/web", "public"]

[vars]
ACCESS_TEAM_DOMAIN = "https://your-team.cloudflareaccess.com"
ACCESS_AUD = "your-access-application-aud"
OWNER_EMAIL = "you@example.com"
OWNER_USER_ID = "11111111-1111-1111-1111-111111111111"

[assets]
directory = "./dist"

[[d1_databases]]
binding = "DB"
database_name = "grapevine-db"
database_id = "your-database-id-here"
```

- **`workers_dev`**: Set to `false` so the Worker is reachable only through its custom domain.
- **`routes`**: Attaches the Worker to a custom domain. This must be a top-level key, placed before any `[table]` header.
- **`[build].command`**: Builds the Astro frontend before the Worker runs or deploys.
- **`[build].watch_dir`**: Watches the frontend source and public files for changes during local development.
- **`[vars]`**: Cloudflare Access validation settings and the single owner identity. These are not credentials, but the committed file keeps placeholder values. Deploys inject the real values from environment variables with `scripts/with-worker-vars.mjs` (see [Production Configuration](#production-configuration)).
- **`[assets].directory`**: Serves the built static files from `dist/` through the Workers assets binding.
- **`database_id`**: The committed value is a placeholder. `scripts/with-d1-database-id.mjs` injects the real ID from `CLOUDFLARE_D1_DATABASE_ID` while a command runs.

## Astro Configuration (`astro.config.mjs`)

Astro reads pages from `src/web/`, builds static output to `dist/`, and uses the `@tailwindcss/vite` plugin to process Tailwind CSS. The `public/` directory is copied into the generated output for static assets such as the favicon.

## Database Bindings (`wrangler.toml`)

The application binds to Cloudflare D1 via the `wrangler.toml` file:

- **`binding`**: The environment property name exposed on the Worker context (`env.DB` or `c.env.DB`).
- **`database_name`**: The friendly name of your D1 database instance.
- **`database_id`**: The unique identifier for your remote production D1 database (generated via `cf d1 create --name grapevine-db`).

## Production Configuration

Production deploys read these values from environment variables in your shell. The `scripts/with-worker-vars.mjs` script writes them into `[vars]` in `wrangler.toml` only while the deploy command runs, then restores the placeholders:

```bash
export ACCESS_TEAM_DOMAIN="https://team-name.cloudflareaccess.com"
export ACCESS_AUD="<aud-tag>"
export OWNER_EMAIL="you@example.com"
export OWNER_USER_ID="11111111-1111-1111-1111-111111111111"
export CLOUDFLARE_D1_DATABASE_ID="<database-id>"

node scripts/with-d1-database-id.mjs node scripts/with-worker-vars.mjs npm run deploy
```

The Access values can instead be stored as Worker secrets with the Cloudflare CLI (`cf`). Secrets are kept outside the repository and don't need the variable script:

```bash
cf workers secrets update ACCESS_TEAM_DOMAIN --worker grapevine
cf workers secrets update ACCESS_AUD --worker grapevine
cf workers secrets update OWNER_EMAIL --worker grapevine
cf workers secrets update OWNER_USER_ID --worker grapevine
```

In a terminal, `cf workers secrets update` prompts for the secret type and value. In CI or a script, pass `--type secret_text` and pipe the value through standard input:

```bash
echo "$ACCESS_TEAM_DOMAIN" | cf workers secrets update ACCESS_TEAM_DOMAIN --worker grapevine --type secret_text
```

Local `.dev.vars` values are not uploaded. Production values must be set separately, either through the environment variables above or as Worker secrets. Don't put real values in the committed `[vars]` block.

`ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` must match the Cloudflare Access application protecting the deployed hostname. `OWNER_USER_ID` must match the seeded row created by `src/db/migrations/006_single_user.sql`.
