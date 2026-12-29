# Environment Variables & Configuration

Grapevine is configured using Cloudflare Workers bindings and environment variables. Authentication is handled by Cloudflare Access, so the Worker needs the Access team domain, application audience, and owner identity.

> **Note:** The repository currently uses `wrangler.toml`. Run `cf migrate` once (preview with `cf migrate --dry-run`) to convert it to `cloudflare.config.ts` before using `cf dev`, `cf build`, or `cf deploy`.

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

- **`[build].command`**: Builds the Astro frontend before the Worker runs or deploys.
- **`[build].watch_dir`**: Watches the frontend source and public files for changes during local development.
- **`[vars]`**: Cloudflare Access validation settings and the single owner identity. These are not credentials; they can also be stored with `cf workers secrets update <SECRET_NAME> --worker grapevine` if you prefer not to keep them in `wrangler.toml`.
- **`[assets].directory`**: Serves the built static files from `dist/` through the Workers assets binding.

## Astro Configuration (`astro.config.mjs`)

Astro reads pages from `src/web/`, builds static output to `dist/`, and uses the `@tailwindcss/vite` plugin to process Tailwind CSS. The `public/` directory is copied into the generated output for static assets such as the favicon.

## Database Bindings (`wrangler.toml`)

The application binds to Cloudflare D1 via the `wrangler.toml` file:

- **`binding`**: The environment property name exposed on the Worker context (`env.DB` or `c.env.DB`).
- **`database_name`**: The friendly name of your D1 database instance.
- **`database_id`**: The unique identifier for your remote production D1 database (generated via `cf d1 create --name grapevine-db`).

## Production Configuration

The production values can be set in `wrangler.toml` under `[vars]`, or as Worker secrets with the Cloudflare CLI (`cf`):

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

If a value exists in both `wrangler.toml` and as a Worker secret, the secret takes precedence. Local `.dev.vars` values are not uploaded; production values must be set separately.

`ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` must match the Cloudflare Access application protecting the deployed hostname. `OWNER_USER_ID` must match the seeded row created by `src/db/migrations/006_single_user.sql`.
