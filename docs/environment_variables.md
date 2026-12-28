# Environment Variables & Configuration

Grapevine is configured using Cloudflare Workers bindings and environment variables.

## Local Development Configuration

For local development with Wrangler, environment variables and secrets are defined in `.dev.vars` at the repository root. A template is provided in `.dev.vars.example`:

```bash
# Copy example file
cp .dev.vars.example .dev.vars
```

### Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `PEPPER` | Yes | Secret pepper string used in cryptographic password hashing (`HMAC-SHA256` key for `PBKDF2`). Read from `env.PEPPER` at runtime. Must be set in `.dev.vars` for local development and as a Worker secret in production. Registration and login return `500` if it is missing or empty. Changing it invalidates existing password hashes. |

Example `.dev.vars`:

```bash
PEPPER=your-random-secret-here
```

## Worker Build & Static Assets (`wrangler.toml`)

Wrangler is configured to build the Astro site and serve its generated static files alongside the Worker:

```toml
name = "grapevine"
main = "src/worker.ts"
compatibility_date = "2024-11-16"

[build]
command = "npx astro build"
watch_dir = ["src/web", "public"]

[assets]
directory = "./dist"

[[d1_databases]]
binding = "DB"
database_name = "grapevine-db"
database_id = "your-database-id-here"
```

- **`[build].command`**: Builds the Astro frontend before the Worker runs or deploys.
- **`[build].watch_dir`**: Watches the frontend source and public files for changes during local development.
- **`[assets].directory`**: Serves the built static files from `dist/` through the Workers assets binding.

## Astro Configuration (`astro.config.mjs`)

Astro reads pages from `src/web/`, builds static output to `dist/`, and uses the `@tailwindcss/vite` plugin to process Tailwind CSS. The `public/` directory is copied into the generated output for static assets such as the favicon.

## Database Bindings (`wrangler.toml`)

The application binds to Cloudflare D1 via the `wrangler.toml` file:

- **`binding`**: The environment property name exposed on the Worker context (`env.DB` or `c.env.DB`).
- **`database_name`**: The friendly name of your D1 database instance.
- **`database_id`**: The unique identifier for your remote production D1 database (generated via `npx wrangler d1 create grapevine-db`).

## Production Secrets

For production deployments on Cloudflare Workers, `PEPPER` is a required secret managed with the Wrangler CLI:

```bash
# Set production PEPPER secret
npx wrangler secret put PEPPER
```

The value is exposed to the Worker as `env.PEPPER` and is passed to `hashPassword` and `verifyPassword` in `src/services/auth.service.ts`. Local `.dev.vars` values are not uploaded; production secrets must be set separately with `wrangler secret put`.
