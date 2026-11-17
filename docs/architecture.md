# Architecture

## Project Scope

Grapevine is a personal finance web application built on the [Cloudflare Workers](https://workers.cloudflare.com/) edge computing platform with [Cloudflare D1](https://developers.cloudflare.com/d1/) serverless SQLite database. It provides a RESTful API and a responsive Single Page Application (SPA) for managing bank accounts, tracking financial transactions, and user authentication.

## Technology Stack

- **Runtime**: Cloudflare Workers (V8 JavaScript / Web Standards Engine)
- **Framework**: [Hono](https://hono.dev/) web framework for lightweight, performant routing
- **Language**: TypeScript
- **Database**: Cloudflare D1 (Edge SQLite)
- **Frontend**: Single-page application using modern vanilla HTML5, CSS3, and JavaScript, served directly from the Worker edge

## Components

### Entry Point & Worker
- `src/worker.ts` is the application composition root. It configures CORS middleware, registers static frontend asset routes (`/`, `/styles.css`, `/app.js`), binds public authentication routes, applies session middleware to protected endpoints, and mounts the accounts and transactions API routers.

### Middleware
- `src/middleware/session.ts` intercepts requests to protected routes (`/api/accounts/*`, `/api/transactions/*`). It extracts the `session_id` cookie, validates the session against the D1 database, verifies expiration, and injects the authenticated `userId` into the request context.

### Services
- `src/services/auth.service.ts` encapsulates authentication and cryptographic operations:
  - Password hashing using PBKDF2 with HMAC-SHA256 (600,000 iterations conforming to OWASP recommendations), 16-byte random salts, and secret peppering.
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
- `src/frontend/`: Contains the SPA assets (`index.html`, `styles.css`, `app.js`) and `assets.ts` providing bundled delivery via the Worker. It features client-side state management, async REST communication, and views for authentication, account balances, and transaction recording.

## Request & Authentication Flow

1. **Authentication**: Users submit credentials to `/api/auth/register` or `/api/auth/login`. On successful authentication, the server creates a session record in D1 and sets an `HttpOnly`, `Secure`, `SameSite=Strict` cookie named `session_id`.
2. **Authorization**: Subsequent requests to `/api/accounts/*` and `/api/transactions/*` include the cookie. `sessionMiddleware` verifies the session's validity and attaches `userId` to the request context.
3. **Data Isolation**: Route handlers scope all query operations strictly to the authenticated `userId`, ensuring complete isolation across users.
