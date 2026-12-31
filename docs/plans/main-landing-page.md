# Development Plan: Main Landing Page (Desktop First)

## Goal

Replace the current `/login` landing page (`src/web/pages/login.astro`) with a proper main landing page for the Grapevine finance app at `/`. The current login page will be reused as the app's logout page at `/logout` rather than discarded. The new main page will present a desktop-first dashboard overview using the existing Cloudflare Access-authenticated API, and keep mobile responsiveness as a later follow-up.

The selected layout is **Option A: classic sidebar dashboard** from the layout proposals, styled with the existing dark zinc / translucent-card visual language.

## Scope

### In scope

- New Astro page at `src/web/pages/index.astro` serving the dashboard at `/`.
- Navigation with active state for the current page, structured so the desktop sidebar becomes the mobile bottom navigation. The same navigation items and markup should be reused for both layouts.
- Top bar with page title, signed-in owner name, and Sign out link.
- Summary cards computed from existing API data.
- Accounts grid with account name, type, balance, and currency.
- Recent transactions list with description, date, status, and signed amount.
- Reuse the current login page content (`src/web/pages/login.astro`) as the logout page at `/logout` (for example `src/web/pages/logout.astro`), keeping the owner lookup and sign-out link.
- Update Worker and documentation so `/` serves the new main page instead of redirecting to `/login`.
- Desktop layout targeting a 1280px+ viewport, with a reasonable fallback at tablet widths.

### Out of scope (for this plan)

- Full mobile layout polish, to be handled in a later phase. The navigation structure will already map to a bottom navigation bar; only the final mobile styling/behavior is deferred.
- Creating, editing, and deleting accounts or transactions from the UI.
- Filtering, search, sorting, and pagination for transactions.
- Charts and historical balance trends.
- Multi-user or self-registration UI.

## Current State (as of this plan)

- `src/worker.ts` redirects `/login` to `/` (Phase 1); `/` serves the main dashboard shell `dist/index.html`.
- `src/web/pages/index.astro` is the main dashboard shell at `/`, and `src/web/pages/logout.astro` is the reused sign-out page at `/logout` that fetches `GET /api/auth/me` and links to `GET /api/auth/logout`.
- `src/web/layouts/BaseLayout.astro` provides metadata, an animated background, and shared global styles.
- `src/web/styles/global.css` imports Tailwind CSS and sets base `body` styles.
- Existing API endpoints available to the UI:
  - `GET /api/auth/me` -> `{ user: { id, username } }`
  - `GET /api/auth/logout` -> redirect to Cloudflare Access logout
  - `GET /api/accounts` -> `{ accounts: Account[] }`
  - `GET /api/transactions` -> `{ transactions: Transaction[] }` (ordered by `date DESC`)
  - `POST /api/accounts`, `DELETE /api/accounts/:id`
  - `POST /api/transactions`, `GET /api/transactions/:id`, `PUT /api/transactions/:id`, `DELETE /api/transactions/:id`
- `accounts.balance` and `transactions.amount` are stored as integer cents in D1.
- Transaction direction is explicit: `transactions.type` is `income` or `expense`, and `transactions.amount` is a non-negative integer in cents. The type, not the sign of `amount`, determines whether a transaction is displayed as `+` or `-`. This Phase 0 backend prerequisite is implemented (see below).

## Target Layout

```text
┌────────────┬─────────────────────────────────────────────────────┐
│ Grapevine  │ Overview                               owner  Logout │
│            ├─────────────────────────────────────────────────────┤
│ ● Overview │ Summary cards (total balance, accounts, expenses)  │
│   Accounts │                                                      │
│   Txns     │ Accounts                              + Add account│
│            │ Account cards grid                                 │
│            │                                                      │
│            │ Recent transactions                   + New txn  │
│            │ Transaction rows                                   │
└────────────┴─────────────────────────────────────────────────────┘
```

## Proposed File Structure

```text
src/web/
  pages/
    index.astro          # New dashboard page at /
    logout.astro         # Reused from current login.astro; sign-out page at /logout
  layouts/
    BaseLayout.astro     # Existing shared layout (reused)
  components/            # Optional new components if the page grows
    Navigation.astro   # Shared nav items, rendered as desktop sidebar or mobile bottom bar
    AccountCard.astro
    TransactionList.astro
  lib/
    api.ts                # Optional typed fetch helpers shared by pages
    format.ts             # Optional currency/date formatting helpers
  styles/
    global.css            # Existing Tailwind entry
```

Component extraction is optional for the first pass; a single `index.astro` is acceptable if it stays readable. Extract components only when the file becomes hard to maintain.

## Data Model Mapping

| UI element | Source | Notes |
| :--- | :--- | :--- |
| Owner name | `GET /api/auth/me` -> `user.username` | Falls back to `Unknown` on error, matching the existing page's behavior (reused on `/logout`). |
| Sign out | `GET /api/auth/logout` | Full navigation link; server redirects to Cloudflare Access logout. |
| Total balance | Sum of `accounts[].balance` | Stored in cents; divide by 100 for display. Group by `currency` instead of mixing currencies if more than one currency exists. |
| Accounts count | `accounts.length` | Simple summary metric. |
| Account cards | `GET /api/accounts` -> `accounts[]` | Fields: `id`, `name`, `type`, `balance`, `currency`. |
| Recent transactions | `GET /api/transactions` -> `transactions[]` | Fields used: `id`, `account_id`, `description`, `date`, `amount`, `currency`, `status`. Sort order is already `date DESC`. Slice to a recent count (for example 5–10) for the landing page. |
| Transaction amount sign/color | `transactions[].type` plus `amount` | Design: `type` decides the sign (`income` -> positive, `expense` -> negative), while `amount` is stored as a non-negative cent value. Prefix income with `+`, render expenses in red and income in green. See “Transaction type prerequisite” below. |
| Transaction status | `transactions[].status` | Render `pending`, `completed`, or `cancelled` with distinct styling. |

### Edge cases to handle

- **Multiple currencies:** do not show a single misleading total. Group totals by `currency` (for example `$12,340.50 · €500.00`), or display per-currency summary rows.

### Currency formatting

Use `Intl.NumberFormat` with `style: "currency"` and the default `currencyDisplay` (symbol), which gives the conventional finance UI appearance. Use `signDisplay: "exceptZero"` for transaction amounts so positive amounts show `+$2,500.00`, negative amounts show `-$4.50`, and zero shows `$0.00`.

```ts
new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: code, // normalized 3-letter code from the API, e.g. "USD"
  signDisplay: "exceptZero",
}).format(cents / 100);
```

Behavior to preserve in the implementation:

- `accounts.balance` and `transactions.amount` are stored in integer cents; divide by 100 before formatting.
- Use the currency symbol output (`$`, `€`, `£`) from the default `currencyDisplay`, not the currency code output. Symbols are preferred over the legacy `USD 3200.00` style.
- Use an explicit locale (`en-US`) rather than the runtime default so formatting is deterministic.
- Guard malformed currency codes with `try`/`catch` (the API accepts any truthy `currency` string) and fall back to `${code} ${(cents / 100).toFixed(2)}`.
- Rely on `Intl` for grouping separators, sign placement, and currency-specific fraction digits (for example JPY shows zero decimals).

### Transaction type prerequisite (implemented)

Phase 0 is implemented. The schema and API now follow these rules:

- `src/db/migrations/007_transaction_type.sql` adds `type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('income', 'expense'))`, backfills existing rows with `amount > 0` -> `income` and `amount <= 0` -> `expense`, then normalizes `amount` with `ABS(amount)`.
- `src/db/models.ts` exports `TransactionType = 'income' | 'expense'` and `Transaction.type: TransactionType`.
- `src/db/queries/transactions.sql` and `src/db/transactions.ts` read/write `type` in `AddTransaction` and `UpdateTransactionById`.
- `src/routes/transactions.ts` validates amounts as non-negative integers in cents and requires `type` to be `income` or `expense` on `POST /api/transactions`; `PUT /api/transactions/:id` validates the same rules when `amount` or `type` is supplied.
- `GET` endpoints return the new `type` field through `SELECT *`.
- `docs/database.md` and `docs/api.md` document the new column, request fields, and validation errors.

Frontend display derives the signed value from `type`:

```js
const signedCents = txn.type === "expense"
  ? -Math.abs(txn.amount)
  : Math.abs(txn.amount);
const label = formatCurrency(signedCents, txn.currency);
```

The formatter's `signDisplay: "exceptZero"` then produces `-$4.50` and `+$2,500.00`. When the future transaction form is added, send a non-negative integer `amount` in cents plus `type: "income" | "expense"`; do not encode the sign in `amount`.

### Writing amounts back to the API (future transaction/account forms)

The API does not convert amounts. `POST /api/transactions` forwards the request's `amount` directly to the `transactions.amount INTEGER` column, and `POST /api/accounts` forwards `balance` directly to `accounts.balance INTEGER`. Both columns store integer cents.

When a future form collects an amount in major units (for example `12.34` in a number input), the frontend must:

1. Parse and validate the input (`Number(value)`, check `Number.isFinite`).
2. Convert to integer cents: `Math.round(value * 100)` (use `Math.round` to avoid floating-point results like `1234.0000000000002`).
3. Send the amount as a non-negative integer in cents plus the transaction `type` (`"income"` or `"expense"`). Do not encode the sign in `amount`.
4. Send the integer `amount` in the JSON body, and use the selected account's `currency` when creating the transaction if the API's default `USD` is not desired.

The reverse conversion (`cents / 100`) applies when displaying values, as described above.
- **No accounts:** show an empty state with a call to action for adding an account.
- **No transactions:** show an empty state in the transactions panel.
- **API failure:** show an inline error state and keep the Sign out link usable.
- **401 from `/api/auth/me`:** display `Unknown` and the returned error, consistent with the existing page. API calls behind Access normally redirect at the edge, but local dev may return JSON errors.
- **Account deletion/creation:** no UI in this phase, so balances only change through the API; the overview should recompute whenever the page loads.

## Implementation Phases

### Phase 1: Routing and page shell (implemented)

- [x] Create `src/web/pages/index.astro` using `BaseLayout`.
- [x] Build the desktop layout shell: fixed-width sidebar on the left, main content column on the right, top bar spanning the content area or full width.
- [x] Structure navigation as a single shared item list/component (`src/web/components/Navigation.astro`) with semantic `<nav>` and `aria-current="page"` for the active item. The desktop sidebar and the mobile bottom navigation render the same items and markup; responsive classes switch between layouts within the 4-5 slot budget.
- [x] Add navigation items: Overview (active), Accounts, Transactions. Add account / New transaction actions are disabled `Coming soon` buttons in the page sections.
- [x] Add top bar with page title, owner name placeholder (`#owner-name`), and Sign out link to `/api/auth/logout`.
- [x] Use in-page anchor links (`#overview`, `#accounts`, `#transactions`) for navigation with matching section IDs, so there are no dead links.
- [x] Reuse the current login page as the logout page: moved `src/web/pages/login.astro` to `src/web/pages/logout.astro`, kept the owner lookup (`GET /api/auth/me`) and Sign out link (`GET /api/auth/logout`), and adjusted the title/copy to make it the sign-out page.
- [x] Update `src/worker.ts` so `/` is served by the static `index.html` instead of redirecting to `/login`. Verified the Workers assets binding serves `dist/index.html` for `/` (`200 OK`).
- [x] Decided `/login` redirects to `/` in `src/worker.ts`; `/logout` is the logout page (assets returns `307` to `/logout/`, then `200`).

### Phase 2: Data loading and auth (implemented)

- [x] Add a small client script in `index.astro` that loads `/api/auth/me`, `/api/accounts`, and `/api/transactions` in parallel with `Promise.all` through an `apiGet<T>` helper.
- [x] Use `credentials: "same-origin"` for all fetches.
- [x] Handle non-OK responses by reading `{ error }` and showing a visible error message in `#dashboard-error` (`role="alert"`); on failure, replace loading placeholders with error text so the page is never stuck loading.
- [x] Render the owner username in the top bar (`#owner-name`), falling back to `Unknown` on failure.
- [x] Add loading placeholders in the accounts (`#accounts-grid`) and transactions (`#transactions-list`) regions.

### Phase 3: Dashboard content (implemented)

- [x] Add the shared `formatCurrency` helper in `src/web/lib/format.ts` using `Intl.NumberFormat` with `style: "currency"`, default symbol display, `signDisplay: "exceptZero"` by default, explicit `en-US` locale, and a fallback for malformed currency codes.
- [x] Summary cards: total balance grouped by currency (joined with ` · `), accounts count, and recent activity count (`transactions.length`).
- [x] Accounts section: responsive grid of account cards showing escaped name, type badge, and formatted balance with symbol output; balance color reflects sign.
- [x] Recent transactions section: list of the 5 most recent transactions with escaped description, date, status badge, signed amount derived from `type`, and rose/emerald amount colors.
- [x] Add "Add account" and "New transaction" buttons as visually disabled `Coming soon` buttons.
- [x] Add empty states for zero accounts and zero transactions.
- [x] Omitted the "View all" affordance because no transactions route exists.

### Phase 4: Styling and polish (implemented)

- [x] Reuse the dark zinc palette and translucent card styling from the existing login page (`bg-zinc-900/50`, `border-zinc-800/50`, `backdrop-blur`, rounded corners).
- [x] Keep the `BaseLayout` animated background visible behind the dashboard; cards use sufficient opacity and `backdrop-blur` to remain readable.
- [x] Desktop-first spacing: `lg:w-64` (16rem) sidebar, `max-w-[1400px]` content container, consistent `p-5` cards, `gap-4`/`gap-6`/`gap-8` spacing.
- [x] Define visual hierarchy: page heading plus subtitle, uppercase summary labels with `text-3xl` values, section headings, muted metadata.
- [x] Ensure color contrast for muted text (`text-zinc-400`), amounts, and status labels; status badges distinguish `pending`, `completed`, `cancelled`, and unknown.
- [x] Verify keyboard focus states on all links and buttons (`:where(a, button, input, select, textarea):focus-visible` outline in `src/web/styles/global.css`).
- [x] Add partial responsiveness (accounts grid is one column on mobile, two at `md`, three at `xl`). Prepare the navigation for the future mobile bottom bar:
  - Desktop (`lg:` and up): sticky left sidebar with the shared nav items, hidden at lower breakpoints only by switching to the bottom bar layout.
  - Mobile (below `lg`): fixed bottom bar with the same nav items, full width, safe-area bottom padding, high z-index (`z-30`), and translucent backdrop.
  - Main container adds `pb-24` below `lg` so content is not obscured by the bottom bar.
  - Top bar uses flex-wrap and keeps owner/Sign out controls accessible on both layouts.
  - Final mobile visual polish remains deferred as planned.

### Phase 5: Verification and documentation (implemented)

- [x] Run `npm run types` (note: it does not type-check `.astro` files). Passed with no errors.
- [x] Run `npm run build` and confirm `dist/index.html` is generated alongside `dist/logout/index.html`. Both were generated along with `dist/_astro/BaseLayout.<hash>.css` and `dist/favicon.svg`.
- [x] Run the local Worker with an RS256 Access JWT (signed by a local test JWKS server) and verify:
  - `/` renders the dashboard (`200 OK`, built script and dashboard markup present).
  - `/logout` renders the reused logout page with the owner username and Sign out link (`200 OK` after the assets layer's `/logout` -> `/logout/` redirect; title `Sign out · Grapevine`, page calls `/api/auth/me`).
  - Owner name loads from `/api/auth/me` (`200 OK`, `{"user":{"id":"11111111-1111-1111-1111-111111111111","username":"owner"}}`).
  - Existing accounts are returned with integer cents and formatted with `Intl.NumberFormat` symbol output by `formatCurrency` (verified `formatCurrency(320000, "USD", { signDisplay: "auto" })` -> `$3,200.00`; API returned `balance: 320000`).
  - Transactions are returned in `date DESC` order with `type`; `formatCurrency` produces `+$2,500.00`, `-$4.50`, and `$0.00` for the expected signed cents.
  - Empty API lists return `{"accounts":[]}` and `{"transactions":[]}` and the dashboard script branches to the corresponding empty-state text.
  - `GET /api/auth/logout` returns `302` with `Location: <ACCESS_TEAM_DOMAIN>/cdn-cgi/access/logout` (verified `http://127.0.0.1:9099/cdn-cgi/access/logout`).
  - `POST /api/transactions` accepted a valid `{ amount: 250000, type: "income" }` (`201`) and rejected `{ amount: -450, type: "expense" }` (`400`, `Amount must be a non-negative integer in cents`).
  - Browser-side DOM rendering was not exercised in a real browser in this environment (no browser/Playwright installed); the built HTML/JS and API responses were inspected directly.
- [x] Update `docs/frontend.md` to describe the new landing page, file structure, and data flow.
- [x] Update `docs/architecture.md`, `docs/api.md`, `docs/frontend.md`, and `docs/deployment.md` website-route descriptions (now `/` dashboard, `/logout` logout page, `/login` redirects to `/`).
- [x] Update `README.md` feature/quick-start text to describe the dashboard, `/logout`, and `/login` redirect.

## Acceptance Criteria

1. Visiting `/` on the deployed Worker displays the dashboard inside Cloudflare Access.
2. The page shows the authenticated owner's username and a working Sign out link.
3. Existing accounts are displayed with name, type, and balance formatted with `Intl.NumberFormat` using the default currency symbol output.
4. Existing transactions are displayed with description, date, status, and a formatted signed amount (`+$2,500.00`, `-$4.50`, `$0.00`), in descending date order.
5. Multiple-currency accounts do not produce an incorrect combined total.
6. Empty account and transaction states are readable and include clear next steps.
7. The layout is usable on a desktop viewport and does not horizontally overflow at tablet widths.
8. `npm run build` succeeds and produces `dist/index.html`.
9. The existing login page is reused as `/logout` and still shows the authenticated owner and a working Sign out link.
10. Documentation accurately reflects the new `/` route and the `/logout` page.
11. No changes are made to API contracts or database schema.

## Risks and Open Questions

- **Assets binding behavior for `/`:** confirm `dist/index.html` is served at `/` with the current Wrangler assets configuration. If not, add an explicit Worker route or assets fallback.
- **Login page role:** decided and implemented in Phase 1: the current login page is now `/logout`, and `/login` redirects to `/`.
- **Currency formatting:** decided: use `Intl.NumberFormat` with `style: "currency"`, default symbol output (conventional look), `signDisplay: "exceptZero"`, explicit `en-US` locale, and a malformed-code fallback. The legacy code's simple `currency + amount.toFixed(2)` format is not used.
- **Transaction amount semantics:** decided and implemented in Phase 0: the transaction's `type` (`income` / `expense`) decides whether the UI displays `+` or `-`, and `amount` is stored as a non-negative integer in cents. The old frontend colored by the sign of `amount`, which this plan replaces.
- **Future mobile work:** decided: the desktop sidebar becomes a bottom navigation bar on mobile. Therefore the navigation must be a shared, layout-agnostic item set from the start (same items, icons/labels, and active state), and the main content must leave bottom spacing so the fixed bar does not cover content. Final mobile visual polish remains deferred.
