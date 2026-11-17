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
| `PEPPER` | Recommended | Secret pepper string used in cryptographic password hashing (`HMAC-SHA256` key for `PBKDF2`). Set a secure random string for production and local environments. |

## Database Bindings (`wrangler.toml`)

The application binds to Cloudflare D1 via the `wrangler.toml` file:

```toml
name = "grapevine"
main = "src/worker.ts"
compatibility_date = "2024-11-16"

[[d1_databases]]
binding = "DB"
database_name = "grapevine-db"
database_id = "your-database-id-here"
```

- **`binding`**: The environment property name exposed on the Worker context (`env.DB` or `c.env.DB`).
- **`database_name`**: The friendly name of your D1 database instance.
- **`database_id`**: The unique identifier for your remote production D1 database (generated via `npx wrangler d1 create grapevine-db`).

## Production Secrets

For production deployments on Cloudflare Workers, manage secrets securely using the Wrangler CLI:

```bash
# Set production PEPPER secret
npx wrangler secret put PEPPER
```
