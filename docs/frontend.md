# Frontend

This document describes the Grapevine frontend: the Astro site in `src/web/`, how it is built and served by the Worker, the main dashboard shell at `/`, and the logout page at `/logout`.

## Overview

The frontend is a static Astro site with two pages:

- `src/web/pages/index.astro` (served at `/`) is the main dashboard. It contains the desktop-first sidebar/top-bar layout, the shared navigation component, the data-loading script, summary cards, account cards, recent transaction rows, and the Sign out link. It loads the owner from `GET /api/auth/me`, `GET /api/accounts`, and `GET /api/transactions`, formats currency with `Intl.NumberFormat`, and shows empty/error states when data is missing or requests fail.
- `src/web/pages/logout.astro` (served at `/logout`) reuses the original login page design as the sign-out page. It shows the authenticated owner by calling `GET /api/auth/me` and provides a link to the Cloudflare Access logout endpoint.

The UI is styled with Tailwind CSS 4 (imported through `src/web/styles/global.css` and wired in with the `@tailwindcss/vite` plugin). Astro builds static HTML and CSS into `dist/`, and the Cloudflare Worker serves those files through its assets binding.

## File Map

| Path | Status | Purpose |
| :--- | :--- | :--- |
| `src/web/pages/index.astro` | Active | Main dashboard at `/`: sidebar/top bar, data loading, summary cards, account cards, recent transaction rows. |
| `src/web/lib/format.ts` | Active | `formatCurrency(cents, currency, options)` using `Intl.NumberFormat` with symbol display, `en-US` locale, `signDisplay` support, and a malformed-currency fallback. |
| `src/web/pages/logout.astro` | Active | Sign-out page at `/logout`, including the client-side owner lookup script. |
| `src/web/components/Navigation.astro` | Active | Shared primary navigation items. Renders as the desktop sidebar and as the mobile bottom bar using the same markup. |
| `src/web/layouts/BaseLayout.astro` | Active | Shared HTML shell, meta tags, animated background, and global layout styles. |
| `src/web/styles/global.css` | Active | Imports Tailwind CSS and sets base `body` styles. |
| `public/favicon.svg` | Active | Favicon copied into `dist/` and linked from `BaseLayout.astro`. |
| `astro.config.mjs` | Active | Astro configuration: source directory, output directory, static output, Tailwind Vite plugin. |
| `dist/` | Build output | Generated static site (`index.html`, `logout/index.html`, `_astro/BaseLayout.<hash>.css`, `favicon.svg`). Not hand-edited. |

## Build and Serving Pipeline

### Astro configuration

`astro.config.mjs`:

```js
export default defineConfig({
  srcDir: './src/web',
  outDir: './dist',
  output: 'static',
  vite: {
    plugins: [tailwindcss()]
  }
});
```

- `srcDir: './src/web'` tells Astro to look for `pages/`, `layouts/`, `components/`, and `styles/` under `src/web/`.
- `outDir: './dist'` writes static output into `dist/`.
- `output: 'static'` produces plain static HTML and CSS with no server rendering at request time.
- The `@tailwindcss/vite` plugin compiles the `@import "tailwindcss";` in `src/web/styles/global.css` and scans the Astro templates for utility classes.

### Worker and assets wiring

- `wrangler.toml` sets `[assets] directory = "./dist"`, so the Workers assets binding serves the Astro build output.
- `[build] command = "npx astro build"` and `watch_dir = ["src/web", "public"]` mean Wrangler builds the site before running or deploying and watches the frontend source and public files during development.
- `cloudflare.config.ts` and `wrangler.config.ts` describe the same setup for the `cf`-style configuration and the experimental Wrangler config (`build.command`, `watchDir`, `assetsDirectory`).
- `src/worker.ts` is the Worker entry point. It registers CORS on `*`, protects `/api/*` with Cloudflare Access middleware, mounts the API routers, and redirects `/login` to `/`. It does not serve HTML itself; non-API paths are handled by the assets binding.
- The assets binding serves `dist/index.html` for `/` and the logout page for `/logout` (the assets layer responds with a `307` redirect from `/logout` to `/logout/` before serving `logout/index.html`).

The built output currently contains:

```text
dist/
  favicon.svg
  index.html
  logout/index.html
  _astro/BaseLayout.<content-hash>.css
```

## Shared layout: `src/web/layouts/BaseLayout.astro`

`BaseLayout.astro` wraps every Astro page and accepts two optional props:

| Prop | Type | Default |
| :--- | :--- | :--- |
| `title` | `string` | `"Grapevine"` |
| `description` | `string` | `"Grapevine — personal finance tracker"` |

It renders:

- `<html lang="en">` with `meta charset="UTF-8"` and `meta name="viewport" content="width=device-width"`.
- `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`.
- `<title>{title}</title>` and `<meta name="description" content={description} />`.
- `<body class="bg-zinc-950 text-zinc-100 min-h-screen font-sans selection:bg-zinc-800 selection:text-zinc-200">`.
- A decorative `<div class="animated-background" aria-hidden="true"></div>` behind the content, followed by `<div class="relative z-10"><slot /></div>`.

The layout's global `<style is:global>` block defines:

- `html { font-family: system-ui, sans-serif; background: #13151a; }`
- `body { margin: 0; overflow-x: hidden; }`
- `.animated-background`: fixed, full-viewport, `z-index: 0`, `pointer-events: none`, with three radial gradients (purple, blue, pink) over `#09090b`.
- `.animated-background::before` and `::after`: two 42rem blurred circles (`filter: blur(80px)`, `opacity: 0.35`, `mix-blend-mode: screen`) drifting with the `float-background` keyframe animation. The first runs for `18s`; the second runs for `24s` with `-8s` delay.
- `@media (prefers-reduced-motion: reduce)` disables both animations.

`src/web/styles/global.css` contains:

```css
@import "tailwindcss";

body {
  background-color: #303030;
  color: #DBDBDB;
  padding: 2rem;
}
```

The `body` rule adds `padding: 2rem` and base colors; utility classes on `<body>` and elements control the actual visual theme.

## Main Dashboard Shell: `src/web/pages/index.astro`

`index.astro` uses `BaseLayout` with `title="Overview · Grapevine"` and a centered, max-width `1400px` flex container. On `lg` and wider screens the container is a horizontal flex layout (`lg:flex-row`); below that it stacks vertically.

Current contents:

1. `<Navigation />` component.
2. Top bar (`<header>`) with:
   - A compact Grapevine wordmark visible below `lg` and the `<h1>Overview</h1>` page title.
   - `Signed in as <span id="owner-name">…</span>`, populated by the client script.
   - `<a href="/api/auth/logout">Sign out</a>`.
3. `<main>` containing:
   - `#dashboard-error`: hidden error banner with `role="alert"`, shown when a dashboard API request fails.
   - `#overview` wrapper with three summary cards: Total balance (`#total-balance`), Accounts (`#accounts-count`), Recent activity (`#recent-activity`). Values start as `…` and are filled by the script.
   - `#accounts` section with a heading, a disabled `+ Add account` button (`title="Coming soon"`), and `#accounts-grid` (starts with “Loading accounts…”).
   - `#transactions` section with a heading “Recent transactions”, a disabled `+ New transaction` button, and `#transactions-list` (starts with “Loading transactions…”).

### Data loading and rendering script

The inline `<script>` at the bottom of `index.astro` imports `formatCurrency` from `../lib/format` and performs the loading and rendering flow:

1. Defines a small `apiGet<T>(endpoint)` helper that calls `fetch(endpoint, { credentials: "same-origin" })`.
2. Parses the JSON body with `res.json().catch(() => ({}))`; if `!res.ok`, throws `new Error(body.error ?? \`Request failed (${res.status})\`)`.
3. On page load, calls `Promise.all` for:
   - `GET /api/auth/me`
   - `GET /api/accounts`
   - `GET /api/transactions`
4. On success:
   - Sets `#owner-name` to `me.user?.username || "Unknown"`.
   - Calls `renderSummary(accounts, transactions)`.
   - Calls `renderAccounts(accounts)`.
   - Calls `renderTransactions(transactions)`.
5. On failure:
   - Sets `#owner-name` to `Unknown`.
   - Sets summary values to `—`.
   - Shows the thrown message in `#dashboard-error` (removing `hidden`).
   - Replaces both regions with `Unable to load accounts.` / `Unable to load transactions.` so nothing stays stuck on a loading state.

#### Summary cards

- **Total balance (`#total-balance`):** sums `account.balance` per currency in a `Map` and formats each total separately, joined with ` · ` (for example `$12,340.50 · €500.00`). This avoids combining different currencies. When there are no accounts, it shows `$0.00`. Uses `formatCurrency(..., { signDisplay: "auto" })`.
- **Accounts (`#accounts-count`):** `accounts.length`.
- **Recent activity (`#recent-activity`):** `transactions.length`.

#### Accounts (`#accounts-grid`)

- Renders a responsive grid (`md:grid-cols-2 xl:grid-cols-3`).
- Each card shows the escaped account `name`, a `type` badge, and the balance formatted with `formatCurrency(balance, currency, { signDisplay: "auto" })`.
- Balance color: rose for negative, emerald for positive, zinc for zero.
- Empty state: “No accounts yet. Account creation is coming soon.”

#### Recent transactions (`#transactions-list`)

- Slices the API list to `RECENT_TRANSACTIONS_LIMIT = 5` rows (the API returns transactions ordered by `date DESC`).
- Direction comes from `type`, not the sign of `amount`:
  ```js
  const magnitude = Math.abs(txn.amount);
  const signedCents = txn.type === "expense" ? -magnitude : magnitude;
  ```
- Amounts are formatted with `formatCurrency(signedCents, txn.currency, { signDisplay: "exceptZero" })`, producing `+$2,500.00`, `-$4.50`, or `$0.00`.
- Amount color: rose for negative, emerald for positive, zinc for zero.
- Each row shows an escaped description (`No description` fallback), a status badge (`pending` amber, `completed` emerald, `cancelled` muted zinc, unknown neutral), the transaction date, and the formatted amount.
- Empty state: “No transactions yet.”

#### Currency helper: `src/web/lib/format.ts`

```ts
formatCurrency(cents: number, currency = "USD", options?: { signDisplay?: "auto" | "always" | "exceptZero" | "never" }): string
```

- Converts cents to major units (`cents / 100`) and formats with `Intl.NumberFormat("en-US", { style: "currency", currency, signDisplay })`.
- Uses the default symbol display (`$`, `€`, `£`) and defaults `signDisplay` to `"exceptZero"`.
- Normalizes currency codes to trimmed uppercase and falls back to `USD` when empty.
- Catches `RangeError` for malformed currency codes and falls back to `${code} ${amount.toFixed(2)}`.
- Example outputs: `formatCurrency(250000, "USD")` -> `+$2,500.00`, `formatCurrency(-450, "USD")` -> `-$4.50`, `formatCurrency(0, "USD")` -> `$0.00`, `formatCurrency(123450, "JPY")` -> `+¥1,235`.

### Navigation component: `src/web/components/Navigation.astro`

The navigation is a single shared item list rendered as semantic `<nav aria-label="Primary">`. Each item is an anchor to an in-page section, so there are no dead links while the app is a single page:

| Label | `href` | Active |
| :--- | :--- | :--- |
| Overview | `#overview` | Yes (`aria-current="page"`) |
| Accounts | `#accounts` | No |
| Transactions | `#transactions` | No |

Responsive behavior (desktop sidebar becomes mobile bottom navigation):

- **Below `lg` (mobile):** `fixed inset-x-0 bottom-0 z-30`, horizontally distributed items, full width, bottom safe-area padding via `env(safe-area-inset-bottom)`, translucent dark backdrop. The main container adds `pb-24` so content is not hidden behind the bar.
- **`lg` and above (desktop):** sticky left sidebar (`lg:w-64`, `lg:h-[calc(100vh-4rem)]`, `lg:sticky lg:top-8`), vertical item stack, translucent zinc panel with border and rounded corners. The Grapevine wordmark and “Personal finance” subtitle are shown at the top of the sidebar.
- The same `<a>` elements are used in both layouts; only layout classes change at the breakpoint.

## Visual Design and Accessibility

- **Palette:** dark zinc surfaces (`bg-zinc-900/50`, `border-zinc-800/50`, `bg-zinc-950`) over the animated gradient background, with `backdrop-blur` on cards and panels.
- **Typography and hierarchy:** page heading with subtitle, uppercase `text-xs tracking-wider` summary labels with `text-3xl` values, `text-lg` section headings, `text-sm`/`text-xs` metadata.
- **Spacing:** `max-w-[1400px]` dashboard container, `16rem` desktop sidebar, `p-5` summary/account cards, `p-4` transaction rows, `gap-4`/`gap-6`/`gap-8` spacing.
- **Color semantics:** positive amounts use `text-emerald-400`, negative amounts use `text-rose-400`, zero/neutral values use `text-zinc-100`; status badges use amber for `pending`, emerald for `completed`, and zinc for `cancelled`/unknown.
- **Focus states:** `src/web/styles/global.css` applies a `2px solid #7aa2f7` outline with `2px` offset to `a`, `button`, `input`, `select`, and `textarea` elements on `:focus-visible`.
- **Contrast:** informative muted text uses `text-zinc-400` on dark zinc backgrounds; placeholders and metadata use the same for readability.
- **Responsive prep:** the accounts grid uses `grid-cols-1` by default, `md:grid-cols-2`, and `xl:grid-cols-3`; the bottom navigation and top-bar wrapping prepare for the deferred mobile polish.

## Logout Page: `src/web/pages/logout.astro`

The page renders a centered card inside `<main class="min-h-[calc(100vh-4rem)] flex items-center justify-center">`. The card has Tailwind utility classes for a translucent zinc panel with rounded corners, border, padding, blur, and hover transitions. The document title is `Sign out · Grapevine`.

Content, top to bottom:

1. Back link `<a href="https://nightails.dev">← nightails.dev</a>`.
2. Heading `Grapevine`, with "vine" styled in a lighter gray.
3. Text: "You are signed in through Cloudflare Access. Use the button below to sign out."
4. Status box containing `Signed in as` and `<span id="username">…</span>`, which starts as an ellipsis until the script resolves.
5. Error paragraph `<p id="auth-error" class="hidden mt-4 text-sm text-rose-400" role="alert"></p>`.
6. Sign-out link `<a href="/api/auth/logout">Sign out</a>`.

### Client-side script

An inline Astro `<script>` (emitted as a module script after the HTML) performs the following:

1. Gets `#username` and `#auth-error` elements.
2. Calls `fetch("/api/auth/me", { credentials: "same-origin" })`.
3. Parses the JSON response with `res.json().catch(() => ({}))` so a non-JSON body does not throw during parsing.
4. If `!res.ok`, throws `new Error(body.error ?? "Not authenticated")`.
5. On success, sets `usernameEl.textContent = body.user.username`.
6. On failure, sets the username to `"Unknown"`, shows the error message (or `"Authentication failed"` when the thrown value is not an `Error`), and removes the `hidden` class from `#auth-error`.

The expected success response from `/api/auth/me` (see `docs/api.md`) is:

```json
{
  "user": { "id": "uuid", "username": "string" }
}
```

Relevant backend behavior:

- `GET /api/auth/me` is implemented in `src/routes/auth.ts`. It returns `401` when `userId` is missing from context, `404` when the owner row is not found, `500` on unexpected errors, and `200` with `{ user: { id, username } }` on success.
- `GET /api/auth/logout` (in the same file) redirects to `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/logout`, where `ACCESS_TEAM_DOMAIN` has any trailing slash stripped.
- All `/api/*` routes pass through `src/middleware/access.ts`, which validates the `Cf-Access-Jwt-Assertion` header (JWKS signature, issuer, audience, 60-second clock tolerance), checks the token email against `OWNER_EMAIL`, verifies the owner row for `OWNER_USER_ID`, and sets `userId` in the request context. Missing/invalid JWT returns `401`; a non-owner email returns `403`; incomplete server configuration or a missing owner row returns `500`.

## Frontend API Surface

| UI element | Request | Notes |
| :--- | :--- | :--- |
| Logout page load | `GET /api/auth/me` | Same-origin fetch with credentials. Renders `user.username` in `#username`. |
| Sign out link (both pages) | `GET /api/auth/logout` | Full navigation; server responds with a redirect to Cloudflare Access logout. |
| Dashboard load | `GET /api/auth/me`, `GET /api/accounts`, `GET /api/transactions` | Same-origin fetches run in parallel with `Promise.all`. Errors are read from `{ error }` and shown in `#dashboard-error`. |

The response and error shapes are documented in [api.md](api.md). Authentication middleware details are in [architecture.md](architecture.md) and [environment_variables.md](environment_variables.md).

## Development and Build Commands

| Command | What it does | Notes |
| :--- | :--- | :--- |
| `npm run dev:web` | Runs `astro dev` | Frontend-only Astro dev server. API calls such as `/api/auth/me` are not served by Astro, so the logout page's user lookup will fail unless requests are proxied to the Worker. |
| `npm run build` | Runs `astro build` | Writes static output to `dist/`. |
| `npm run dev` | Runs `wrangler dev` | Runs the Worker locally; `wrangler.toml`'s `[build]` runs `npx astro build` first and `[assets]` serves `./dist`. Local API calls need a Cloudflare Access JWT in `Cf-Access-Jwt-Assertion` (see [deployment.md](deployment.md)). |
| `npm run deploy` | Runs `astro build && wrangler deploy` | Builds the frontend and deploys Worker plus assets. Production deploys wrap this with the variable-injection scripts (see [deployment.md](deployment.md)). |
| `npm run types` | Runs `tsc --noEmit` | `tsconfig.json` includes `src/**/*.ts`; `.astro` files are not type-checked by this script. |

### Adding or changing pages

1. Add an `.astro` file under `src/web/pages/` (for example `src/web/pages/settings.astro`). Astro maps `pages/index.astro` to `/`, `pages/logout.astro` to `/logout`, and `pages/settings.astro` to `/settings`.
2. Wrap the page in `BaseLayout` imported from `../layouts/BaseLayout.astro` to inherit metadata, the animated background, and global styles.
3. Use Tailwind utility classes directly in the template, or add global rules in `src/web/styles/global.css`.
4. Put static files in `public/`; they are copied to the root of `dist/` (for example `public/favicon.svg` becomes `/favicon.svg`).
5. Run `npm run build` and inspect `dist/`; `dist/` is generated and should not be edited by hand.
6. `src/worker.ts` only implements the `/login` -> `/` redirect; `/` and all other non-API paths are served by the assets binding from `dist/`.

### Adding an API call from the frontend

- Use `fetch("/api/...")` from the browser. In production, Cloudflare Access sits in front of the Worker and supplies the `Cf-Access-Jwt-Assertion` header; the Worker's `accessMiddleware` rejects requests without it.
- Include `credentials: "same-origin"` (as `logout.astro` does) when cookies should be sent.
- Read the `error` field from JSON error responses, following the pattern in `logout.astro`:

  ```js
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error ?? "Request failed");
  }
  ```

- Handle `401` (not authenticated), `403` (JWT email does not match `OWNER_EMAIL`), and `500` (configuration or owner-row problems) as described in [api.md](api.md).

## Known Limitations and Gaps

- Phases 1–4 are implemented: the dashboard loads owner, accounts, and transactions, renders summary cards, account cards, and recent transaction rows, handles empty and error states, and includes the desktop-first styling, focus states, and mobile bottom-bar structure. Account/transaction creation, editing, and deletion UI remain unimplemented (the `+ Add account` and `+ New transaction` buttons are disabled), and final mobile polish remains deferred.
- There are no UI pages or forms for creating, editing, or deleting accounts or transactions, even though the API supports them.
- `npm run types` does not type-check `.astro` files, and no Vitest/Playwright or other frontend test tooling is configured in `package.json`.
- `logout.astro` displays the raw `error` string returned by `/api/auth/me` (for example `"Unauthorized"` or `"Server not initialized"`) in `#auth-error`, and falls back to `"Unknown"` for the displayed username when the request fails.
- The logout page's card is `max-w-md` and centered; the layout uses `min-h-[calc(100vh-4rem)]` on the `<main>` element and `padding: 2rem` from `global.css`, with responsive behavior coming from Tailwind utilities.
- `/logout` responds with a `307` redirect to `/logout/` at the assets layer before serving the page.

## Related Documentation

- [Architecture](architecture.md) - Worker, middleware, API routes, data access, and build overview.
- [API Reference](api.md) - Endpoint shapes, authentication, and error responses.
- [Environment Variables](environment_variables.md) - Access values and build/runtime configuration.
- [Deployment](deployment.md) - Production build, D1 migrations, and Cloudflare Access setup.
- [Database](database.md) - D1 schema and migrations backing the API.
- [Main Landing Page Plan](plans/main-landing-page.md) - Phased implementation plan for the dashboard.
