# Architecture

## Project Scope

Grapevine is a personal finance web application built on the [Cloudflare Workers](https://workers.cloudflare.com/) edge computing platform with [Cloudflare D1](https://developers.cloudflare.com/d1/) serverless SQLite database. It provides a REST API and a static web frontend for managing bank accounts, tracking financial transactions, and single-owner authentication through Cloudflare Access.

## Technology Stack

- **Runtime**: Cloudflare Workers (V8 JavaScript / Web Standards Engine)
- **API Framework**: [Hono](https://hono.dev/) web framework for lightweight, performant routing
- **Language**: TypeScript
- **Database**: Cloudflare D1 (Edge SQLite)
- **Authentication**: Cloudflare Access JWT validation with `jose`
- **Frontend**: [Astro 6](https://astro.build/) static site with [Tailwind CSS 4](https://tailwindcss.com/) via `@tailwindcss/vite`
- **Build & Deployment**: Wrangler builds and deploys the Worker and static assets through `npm run deploy`. The Cloudflare CLI (`cf`) is the intended tool, but it can't build this Astro project yet; see [deployment.md](deployment.md#5-build-and-deploy)

## Components

### Entry Point & Worker
- `src/worker.ts` is the application composition root. It configures CORS middleware, redirects `/login` to `/`, applies Cloudflare Access middleware to `/api/*`, and mounts the auth, accounts, and transactions API routers. Astro-generated static assets are served from `dist` through the Workers assets binding configured in `wrangler.toml`; the main dashboard is `dist/index.html`.

### Middleware
- `src/middleware/access.ts` protects all API routes. It reads the `Cf-Access-Jwt-Assertion` header, verifies the JWT signature against the team's JWKS endpoint (`/cdn-cgi/access/certs`), validates the issuer (`ACCESS_TEAM_DOMAIN`) and audience (`ACCESS_AUD`), rejects tokens whose `email` does not match `OWNER_EMAIL`, verifies the single owner row exists, and injects `OWNER_USER_ID` into the request context as `userId`.

### Services
- `src/services/db.service.ts` provides utility functions (`query`, `queryOne`, `execute`) for executing prepared statements and parameterized queries on Cloudflare D1.

### API Routes
- `src/routes/auth.ts`: Retrieves the current owner profile (`GET /api/auth/me`) and redirects to Cloudflare Access logout (`GET /api/auth/logout`).
- `src/routes/accounts.ts`: Handles listing user accounts (`GET /api/accounts`), account creation (`POST /api/accounts`), and account deletion with ownership verification (`DELETE /api/accounts/:id`).
- `src/routes/transactions.ts`: Handles querying transactions with optional account filtering (`GET /api/transactions`), transaction creation (`POST /api/transactions`), individual lookup (`GET /api/transactions/:id`), transaction updating (`PUT /api/transactions/:id`), and transaction deletion (`DELETE /api/transactions/:id`).

### Data Access Layer
- `src/db/`: Contains type-safe query classes that map application data operations to SQL prepared statements on D1:
  - `UserQueries`: User lookup and creation operations.
  - `AccountQueries`: Account queries and deletion operations.
  - `TransactionQueries`: Transaction queries, insertion, updates, and deletion.
  - `SessionQueries`: Legacy session storage code, no longer used for authentication.
  - `models.ts`: TypeScript interface definitions for all database entities.
- `src/db/migrations/`: SQL migration files defining schema creation, table constraints, and the single-owner user seed.
- `scripts/migrate.mjs`: Runs every SQL file in `src/db/migrations/` in filename order through the project's Wrangler `d1 execute` command; supports local (default) and `--remote` targets.
- `scripts/with-d1-database-id.mjs`: Writes `CLOUDFLARE_D1_DATABASE_ID` into `database_id` in `wrangler.toml` while a command runs, then restores the committed placeholder.
- `scripts/with-worker-vars.mjs`: Writes the Access values and owner identity from environment variables into `[vars]` in `wrangler.toml` while a command runs, then restores the placeholders.

### Frontend
The frontend is documented in detail in [frontend.md](frontend.md).

The Astro frontend is in `src/web/`:
- `pages/index.astro` is the main dashboard shell served at `/`. It renders the desktop sidebar/top bar layout, shared navigation, and placeholder summary, accounts, and transaction sections; data loading is scheduled for Phase 2 of the landing page plan.
- `pages/logout.astro` is the sign-out page at `/logout`. It loads `GET /api/auth/me` and links to the Access logout endpoint.
- `components/Navigation.astro` holds the shared navigation items, rendered as the desktop sidebar and the future mobile bottom bar with the same markup.
- `layouts/BaseLayout.astro` provides the shared page layout, and `styles/global.css` imports Tailwind CSS.
- `public/` contains static files such as the favicon. Astro builds the pages and public files into `dist/`, which the Worker serves through the Workers assets binding.

### Build & Development
- `npm run build` runs `astro build` and writes the static site to `dist/`.
- `npm run dev` starts local Worker development and runs the configured Astro build. It currently uses Wrangler until the project is migrated with `cf migrate`; after migration, use `cf dev`.
- `npm run dev:web` runs the Astro development server for frontend-only work.
- `npm run deploy` builds the site and deploys the Worker with Wrangler. Run it through both injection scripts so the real database ID and Access values are used (see [deployment.md](deployment.md#5-build-and-deploy)). Switch to `cf deploy` once `cf` can build this project.
- `npm run migrate` runs all local database migrations, and `npm run migrate:remote` runs them against the remote D1 database.

## Request & Authentication Flow

1. **Authentication**: A browser request is intercepted by Cloudflare Access before reaching the Worker. Access authenticates the owner through the configured identity provider and injects a signed `Cf-Access-Jwt-Assertion` header.
2. **Authorization**: `accessMiddleware` validates the JWT signature, issuer, audience, and expiry, confirms the owner email, and attaches the fixed `OWNER_USER_ID` to the request context.
3. **Data Ownership**: Route handlers scope all queries to that single owner `userId`. The `users` table contains exactly one row, enforced by a trigger in `006_single_user.sql`.
4. **Local development**: `cf dev` does not have a Cloudflare Access layer in front of it. Developers supply a real Access JWT from `cloudflared access token -app=...` in the `Cf-Access-Jwt-Assertion` header.
