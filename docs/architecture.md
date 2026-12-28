# Architecture

## Project Scope

Grapevine is a personal finance web application built on the [Cloudflare Workers](https://workers.cloudflare.com/) edge computing platform with [Cloudflare D1](https://developers.cloudflare.com/d1/) serverless SQLite database. It provides a REST API and a static web frontend for managing bank accounts, tracking financial transactions, and user authentication.

## Technology Stack

- **Runtime**: Cloudflare Workers (V8 JavaScript / Web Standards Engine)
- **API Framework**: [Hono](https://hono.dev/) web framework for lightweight, performant routing
- **Language**: TypeScript
- **Database**: Cloudflare D1 (Edge SQLite)
- **Frontend**: [Astro 6](https://astro.build/) static site with [Tailwind CSS 4](https://tailwindcss.com/) via `@tailwindcss/vite`
- **Build & Deployment**: Wrangler 4 builds and serves the Worker and static assets

## Components

### Entry Point & Worker
- `src/worker.ts` is the application composition root. It configures CORS middleware, redirects `/` to `/login`, binds public authentication routes, applies session middleware to protected endpoints, and mounts the accounts and transactions API routers. Astro-generated static assets are served from `dist` through the Workers assets binding configured in `wrangler.toml`.

### Middleware
- `src/middleware/session.ts` intercepts requests to protected routes (`/api/auth/me`, `/api/accounts/*`, `/api/transactions/*`). It extracts the `session_id` cookie using Hono's cookie helper, validates the session against the D1 database, verifies expiration, and injects the authenticated `userId` into the request context.

### Services
- `src/services/auth.service.ts` encapsulates authentication and cryptographic operations:
  - Password hashing using PBKDF2 with HMAC-SHA256 (600,000 iterations conforming to OWASP recommendations), 16-byte random salts, and secret peppering using the `PEPPER` binding from `env.PEPPER`.
  - Constant-time hash verification to prevent timing attacks.
  - Secure session token generation and session management with 7-day expiration lifetimes.
- `src/services/db.service.ts` provides utility functions (`query`, `queryOne`, `execute`) for executing prepared statements and parameterized queries on Cloudflare D1.

### API Routes
- `src/routes/auth.ts`: Handles user registration (`POST /api/auth/register`), user login (`POST /api/auth/login`), logout (`POST /api/auth/logout`), and current user profile retrieval (`GET /api/auth/me`).
- `src/routes/accounts.ts`: Handles listing user accounts (`GET /api/accounts`), account creation (`POST /api/accounts`), and account deletion with ownership verification (`DELETE /api/accounts/:id`).
- `src/routes/transactions.ts`: Handles querying transactions with optional account filtering (`GET /api/transactions`), transaction creation (`POST /api/transactions`), individual lookup (`GET /api/transactions/:id`), transaction updating (`PUT /api/transactions/:id`), and transaction deletion (`DELETE /api/transactions/:id`).

### Data Access Layer
- `src/db/`: Contains type-safe query classes that map application data operations to SQL prepared statements on D1:
  - `UserQueries`: User lookup and creation operations.
  - `AccountQueries`: Account queries and deletion operations.
  - `TransactionQueries`: Transaction queries, insertion, updates, and deletion.
  - `SessionQueries`: Active session storage, lookup, and deletion.
  - `models.ts`: TypeScript interface definitions for all database entities.
- `src/db/migrations/`: SQL migration files defining schema creation and table constraints for users, accounts, transactions, merchants, and sessions.

### Frontend
The Astro frontend is in `src/web/`:
- `pages/login.astro` defines the login page and submits credentials to `POST /api/auth/login`.
- `layouts/BaseLayout.astro` provides the shared page layout, and `styles/global.css` imports Tailwind CSS.
- `public/` contains static files such as the favicon. Astro builds the pages and public files into `dist/`, which Wrangler serves through the Workers assets binding.
- `src/frontend/` is a legacy frontend and is not used by the current Astro build.

### Build & Development
- `npm run build` runs `astro build` and writes the static site to `dist/`.
- `npm run dev` runs `wrangler dev` for local Worker development; Wrangler runs the configured Astro build.
- `npm run dev:web` runs the Astro development server for frontend-only work.
- `npm run deploy` builds the site and deploys the Worker with Wrangler.

## Request & Authentication Flow

1. **Authentication**: Users submit credentials to `/api/auth/register` or `/api/auth/login`. On successful authentication, the server creates a session record in D1 and sets an `HttpOnly`, `Secure`, `SameSite=Strict` cookie named `session_id`.
2. **Authorization**: Subsequent requests to `/api/accounts/*` and `/api/transactions/*` include the cookie. `sessionMiddleware` verifies the session's validity and attaches `userId` to the request context.
3. **Data Isolation**: Route handlers scope all query operations strictly to the authenticated `userId`, ensuring complete isolation across users.
