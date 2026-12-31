# Frontend

This document describes the Grapevine frontend: the Astro site in `src/web/`, how it is built and served by the Worker, and the browser-side behavior on the login landing page.

## Overview

The current frontend is a small static Astro site. It contains one page, `src/web/pages/login.astro`, which is the page Cloudflare Access users land on. It shows the name of the authenticated owner by calling `GET /api/auth/me` and provides a link to the Cloudflare Access logout endpoint. There is no index page; the Worker redirects `/` to `/login`.

The UI is styled with Tailwind CSS 4 (imported through `src/web/styles/global.css` and wired in with the `@tailwindcss/vite` plugin). Astro builds static HTML and CSS into `dist/`, and the Cloudflare Worker serves those files through its assets binding.

## File Map

| Path | Status | Purpose |
| :--- | :--- | :--- |
| `src/web/pages/login.astro` | Active | The `/login` landing page, including its client-side user-loading script. |
| `src/web/layouts/BaseLayout.astro` | Active | Shared HTML shell, meta tags, animated background, and global layout styles. |
| `src/web/styles/global.css` | Active | Imports Tailwind CSS and sets base `body` styles. |
| `public/favicon.svg` | Active | Favicon copied into `dist/` and linked from `BaseLayout.astro`. |
| `astro.config.mjs` | Active | Astro configuration: source directory, output directory, static output, Tailwind Vite plugin. |
| `dist/` | Build output | Generated static site (`login/index.html`, `_astro/login.<hash>.css`, `favicon.svg`). Not hand-edited. |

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

- `srcDir: './src/web'` tells Astro to look for `pages/`, `layouts/`, and `styles/` under `src/web/`.
- `outDir: './dist'` writes static output into `dist/`.
- `output: 'static'` produces plain static HTML and CSS with no server rendering at request time.
- The `@tailwindcss/vite` plugin compiles the `@import "tailwindcss";` in `src/web/styles/global.css` and scans the Astro templates for utility classes.

### Worker and assets wiring

- `wrangler.toml` sets `[assets] directory = "./dist"`, so the Workers assets binding serves the Astro build output.
- `[build] command = "npx astro build"` and `watch_dir = ["src/web", "public"]` mean Wrangler builds the site before running or deploying and watches the frontend source and public files during development.
- `cloudflare.config.ts` and `wrangler.config.ts` describe the same setup for the `cf`-style configuration and the experimental Wrangler config (`build.command`, `watchDir`, `assetsDirectory`).
- `src/worker.ts` is the Worker entry point. It registers CORS on `*`, redirects `/` to `/login`, protects `/api/*` with Cloudflare Access middleware, and mounts the API routers. It does not serve HTML itself; non-API paths are handled by the assets binding.

The built output currently contains:

```text
dist/
  favicon.svg
  login/index.html
  _astro/login.<content-hash>.css
```

## Active Frontend: Login Landing Page

### Shared layout: `src/web/layouts/BaseLayout.astro`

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

### Page: `src/web/pages/login.astro`

The page renders a centered card inside `<main class="min-h-[calc(100vh-4rem)] flex items-center justify-center">`. The card has Tailwind utility classes for a translucent zinc panel with rounded corners, border, padding, blur, and hover transitions.

Content, top to bottom:

1. Back link `<a href="https://nightails.dev">← nightails.dev</a>`.
2. Heading `Grapevine`, with "vine" styled in a lighter gray.
3. Text: "You are signed in through Cloudflare Access."
4. Status box containing `Signed in as` and `<span id="username">…</span>`, which starts as an ellipsis until the script resolves.
5. Error paragraph `<p id="auth-error" class="hidden mt-4 text-sm text-rose-400" role="alert"></p>`.
6. Sign-out link `<a href="/api/auth/logout">Sign out</a>`.

#### Client-side script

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

The page only displays identity and sign-out. It does not list accounts or transactions, and it does not call the account or transaction endpoints.

## Frontend API Surface

| UI element | Request | Notes |
| :--- | :--- | :--- |
| Page load | `GET /api/auth/me` | Same-origin fetch with credentials. Renders `user.username` in `#username`. |
| Sign out link | `GET /api/auth/logout` | Full navigation; server responds with a redirect to Cloudflare Access logout. |

The response and error shapes are documented in [api.md](api.md). Authentication middleware details are in [architecture.md](architecture.md) and [environment_variables.md](environment_variables.md).

## Development and Build Commands

| Command | What it does | Notes |
| :--- | :--- | :--- |
| `npm run dev:web` | Runs `astro dev` | Frontend-only Astro dev server. API calls such as `/api/auth/me` are not served by Astro, so the page's user lookup will fail unless requests are proxied to the Worker. |
| `npm run build` | Runs `astro build` | Writes static output to `dist/`. |
| `npm run dev` | Runs `wrangler dev` | Runs the Worker locally; `wrangler.toml`'s `[build]` runs `npx astro build` first and `[assets]` serves `./dist`. Local API calls need a Cloudflare Access JWT in `Cf-Access-Jwt-Assertion` (see [deployment.md](deployment.md)). |
| `npm run deploy` | Runs `astro build && wrangler deploy` | Builds the frontend and deploys Worker plus assets. Production deploys wrap this with the variable-injection scripts (see [deployment.md](deployment.md)). |
| `npm run types` | Runs `tsc --noEmit` | `tsconfig.json` includes `src/**/*.ts`; `.astro` files are not type-checked by this script. |

### Adding or changing pages

1. Add an `.astro` file under `src/web/pages/` (for example `src/web/pages/settings.astro`). Astro maps `pages/login.astro` to `/login`.
2. Wrap the page in `BaseLayout` imported from `../layouts/BaseLayout.astro` to inherit metadata, the animated background, and global styles.
3. Use Tailwind utility classes directly in the template, or add global rules in `src/web/styles/global.css`.
4. Put static files in `public/`; they are copied to the root of `dist/` (for example `public/favicon.svg` becomes `/favicon.svg`).
5. Run `npm run build` and inspect `dist/`; `dist/` is generated and should not be edited by hand.
6. If a new route should be the site root, update the `app.get('/', ...)` redirect in `src/worker.ts` (currently it always redirects to `/login`).

### Adding an API call from the frontend

- Use `fetch("/api/...")` from the browser. In production, Cloudflare Access sits in front of the Worker and supplies the `Cf-Access-Jwt-Assertion` header; the Worker's `accessMiddleware` rejects requests without it.
- Include `credentials: "same-origin"` (as `login.astro` does) when cookies should be sent.
- Read the `error` field from JSON error responses, following the pattern in `login.astro`:

  ```js
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error ?? "Request failed");
  }
  ```

- Handle `401` (not authenticated), `403` (JWT email does not match `OWNER_EMAIL`), and `500` (configuration or owner-row problems) as described in [api.md](api.md).

## Known Limitations and Gaps

- The frontend is a single landing page. There are no UI pages for accounts or transactions, even though the API supports them.
- There is no `src/web/pages/index.astro`; requests to `/` are redirected to `/login` by the Worker. A 404 for unknown static paths is left to the Workers assets binding.
- `npm run types` does not type-check `.astro` files, and no Vitest/Playwright or other frontend test tooling is configured in `package.json`.
- `login.astro` displays the raw `error` string returned by `/api/auth/me` (for example `"Unauthorized"` or `"Server not initialized"`) in `#auth-error`, and falls back to `"Unknown"` for the displayed username when the request fails.
- The login page's card is `max-w-md` and centered; the layout uses `min-h-[calc(100vh-4rem)]` on the `<main>` element and `padding: 2rem` from `global.css`, with responsive behavior coming from Tailwind utilities.

## Related Documentation

- [Architecture](architecture.md) - Worker, middleware, API routes, data access, and build overview.
- [API Reference](api.md) - Endpoint shapes, authentication, and error responses.
- [Environment Variables](environment_variables.md) - Access values and build/runtime configuration.
- [Deployment](deployment.md) - Production build, D1 migrations, and Cloudflare Access setup.
- [Database](database.md) - D1 schema and migrations backing the API.
