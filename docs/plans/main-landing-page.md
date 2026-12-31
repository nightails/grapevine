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

- `src/worker.ts` redirects `/` to `/login`.
- `src/web/pages/login.astro` fetches `GET /api/auth/me`, displays the owner username, and links to `GET /api/auth/logout`. This page is the candidate to reuse as the logout page at `/logout`.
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
- There is currently no transaction `type` (income/expense) column or API field. The design decision is that transaction type, not the sign of `amount`, determines whether a transaction is displayed as `+` or `-`, so backend changes are required before the dashboard can rely on it.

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
| Transaction amount sign/color | `transactions[].type` plus `amount` | Design: `type` decides the sign (`income` -> positive, `expense` -> negative), while `amount` is stored as a non-negative cent value. Prefix income with `+`, render expenses in red and income in green. Requires new backend fields; see “Transaction type prerequisite” below. |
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

### Transaction type prerequisite (not yet implemented)

The current codebase has no transaction type field. Checking the existing implementation:

- `src/db/migrations/003_transactions.sql` defines `transactions` with `id`, timestamps, `user_id`, `account_id`, `merchant`, `amount`, `currency`, `description`, `status`, and `date`. There is no `type` column.
- `src/db/models.ts` `Transaction` mirrors those columns and has no `type`.
- `src/db/queries/transactions.sql` and `src/db/transactions.ts` insert/update only the existing columns; `PUT` updates `amount`, `description`, `status`, and `date`.
- `src/routes/transactions.ts` accepts `account_id`, `amount`, `currency`, `description`, `status`, and `date` on `POST`, and `amount`, `description`, `status`, and `date` on `PUT`. There is no `type` input or validation.
- Sign has therefore only ever been implicit in the numeric value of `amount` (the removed legacy frontend colored amounts by `amount >= 0`).

Required changes to implement the type-based design:

1. **Migration:** add a new migration (for example `src/db/migrations/007_transaction_type.sql`) instead of editing `003_transactions.sql`. Add a column such as `type TEXT NOT NULL DEFAULT 'expense' CHECK (type IN ('income', 'expense'))`, and backfill existing rows (for example negative `amount` -> `expense`, positive `amount` -> `income`, or a chosen default) before enforcing constraints. Apply it with `npm run migrate` locally and `npm run migrate:remote` for production.
2. **Types:** extend `Transaction` in `src/db/models.ts` with `type: 'income' | 'expense'` (or a shared `TransactionType` union).
3. **Queries:** update `AddTransaction` and `UpdateTransactionById` in `src/db/queries/transactions.sql` and `src/db/transactions.ts` to read/write `type`.
4. **Routes:** update `POST /api/transactions` in `src/routes/transactions.ts` to accept and validate `type` (defaulting only if appropriate), and allow it on `PUT /api/transactions/:id`. `GET` endpoints already return `SELECT *`, so they will include the new column automatically.
5. **Display:** derive the signed amount in the frontend from type:
   ```js
   const signedCents = txn.type === "expense"
     ? -Math.abs(txn.amount)
     : Math.abs(txn.amount);
   const label = formatCurrency(signedCents, txn.currency);
   ```
   The formatter's `signDisplay: "exceptZero"` then produces `-$4.50` and `+$2,500.00`.
6. **Write path:** when the future transaction form is added, send a non-negative `amount` in cents plus `type: "income" | "expense"`; do not encode the sign in `amount`.
7. **Docs and tests:** update `docs/api.md` (transaction request/response fields), `docs/database.md`, and `docs/frontend.md`, and verify existing transactions render correctly after the migration.

Until this backend change is applied, the dashboard has only `amount` and would have to fall back to `amount >= 0` for sign/color. The plan assumes the transaction type change lands before or with the main landing page.

### Writing amounts back to the API (future transaction/account forms)

The API does not convert amounts. `POST /api/transactions` forwards the request's `amount` directly to the `transactions.amount INTEGER` column, and `POST /api/accounts` forwards `balance` directly to `accounts.balance INTEGER`. Both columns store integer cents.

When a future form collects an amount in major units (for example `12.34` in a number input), the frontend must:

1. Parse and validate the input (`Number(value)`, check `Number.isFinite`).
2. Convert to integer cents: `Math.round(value * 100)` (use `Math.round` to avoid floating-point results like `1234.0000000000002`).
3. Send the amount as a non-negative integer in cents plus the transaction `type` (`"income"` or `"expense"`), after the type field described above is added. Do not encode the sign in `amount`.
4. Send the integer `amount` in the JSON body, and use the selected account's `currency` when creating the transaction if the API's default `USD` is not desired.

The reverse conversion (`cents / 100`) applies when displaying values, as described above.
- **No accounts:** show an empty state with a call to action for adding an account.
- **No transactions:** show an empty state in the transactions panel.
- **API failure:** show an inline error state and keep the Sign out link usable.
- **401 from `/api/auth/me`:** display `Unknown` and the returned error, consistent with the existing page. API calls behind Access normally redirect at the edge, but local dev may return JSON errors.
- **Account deletion/creation:** no UI in this phase, so balances only change through the API; the overview should recompute whenever the page loads.

## Implementation Phases

### Phase 1: Routing and page shell

- [ ] Create `src/web/pages/index.astro` using `BaseLayout`.
- [ ] Build the desktop layout shell: fixed-width sidebar on the left, main content column on the right, top bar spanning the content area or full width.
- [ ] Structure navigation as a single shared item list/component (`Navigation.astro` or equivalent) with semantic `<nav>` and `aria-current="page"` for the active item. The desktop sidebar and the future mobile bottom navigation must render the same items, so do not hardcode desktop-only markup inside the sidebar container.
- [ ] Add navigation items: Overview (active), Accounts, Transactions, and any Add account / New transaction actions. Keep the item set small enough to fit in a 4-5 slot bottom bar on mobile.
- [ ] Add top bar with page title, owner name placeholder, and Sign out link to `/api/auth/logout`.
- [ ] Decide the navigation behavior for placeholder links: either disabled/inactive labels, anchor links to sections on the page, or links to future routes. Avoid dead links.
- [ ] Reuse the current login page as the logout page: move `src/web/pages/login.astro` to `src/web/pages/logout.astro`, keep the owner lookup (`GET /api/auth/me`) and Sign out link (`GET /api/auth/logout`), and adjust the copy/title to make it the sign-out page.
- [ ] Update `src/worker.ts` so `/` is served by the static `index.html` instead of redirecting to `/login`. Verify the Workers assets binding serves `dist/index.html` for `/`.
- [ ] Decide whether `/login` should be removed, redirect to `/logout`, or be kept; the intended behavior is that `/logout` is the logout page.

### Phase 2: Data loading and auth

- [ ] Add a small client script in `index.astro` (or `src/web/lib/api.ts` if shared) that loads `/api/auth/me`, `/api/accounts`, and `/api/transactions` in parallel with `Promise.all`.
- [ ] Use `credentials: "same-origin"` for all fetches.
- [ ] Handle non-OK responses by reading `{ error }` and showing a visible error message; never leave the page stuck on loading placeholders.
- [ ] Render the owner username in the top bar.
- [ ] Add loading placeholders in the accounts and transactions regions.

### Phase 3: Dashboard content

- [ ] Add the shared `formatCurrency` helper using `Intl.NumberFormat` with `style: "currency"`, default symbol display, `signDisplay: "exceptZero"`, explicit `en-US` locale, and a fallback for malformed currency codes.
- [ ] Summary cards: total balance (grouped by currency if needed), accounts count, and recent activity count or monthly spending/income summary from transactions.
- [ ] Accounts section: responsive grid of account cards showing name, type badge, and formatted balance (the symbol already conveys the currency).
- [ ] Recent transactions section: list/table with description, date, status badge, signed amount, and colored amount classes.
- [ ] Add "Add account" and "New transaction" buttons. For this phase they can either link to future routes or be visually disabled with a tooltip/status note; do not show broken form buttons.
- [ ] Add empty states for zero accounts and zero transactions.
- [ ] Add a small "View all" affordance for transactions only if a target exists; otherwise omit.

### Phase 4: Styling and polish

- [ ] Reuse the dark zinc palette and translucent card styling from the existing login page (`bg-zinc-900/50`, `border-zinc-800/50`, `backdrop-blur`, rounded corners).
- [ ] Keep the `BaseLayout` animated background visible behind the dashboard; ensure cards remain readable with sufficient opacity.
- [ ] Desktop-first spacing: sidebar width around `16rem`–`18rem`, content max-width around `1200px`–`1400px`, consistent card padding and gaps.
- [ ] Define visual hierarchy: page heading, summary metrics, sections, and muted metadata.
- [ ] Ensure color contrast for muted text, amounts, and status labels.
- [ ] Verify keyboard focus states on all links and buttons.
- [ ] Add partial responsiveness (grid collapses below `1024px`). Prepare the navigation for the future mobile bottom bar:
  - Desktop (for example `lg:` and up): fixed left sidebar, hidden below the breakpoint.
  - Mobile (below the breakpoint): fixed bottom bar with the same nav items, full width, safe-area padding, and a high z-index.
  - Add bottom padding to the main content on mobile so the transaction list is not obscured by the bottom bar.
  - Keep the top bar's owner/logout controls accessible on both layouts.
  - Do not build the final mobile polish yet, but verify the nav item structure maps cleanly to a bottom bar.

### Phase 5: Verification and documentation

- [ ] Run `npm run types` (note: it does not type-check `.astro` files).
- [ ] Run `npm run build` and confirm `dist/index.html` is generated alongside `dist/logout/index.html`.
- [ ] Run `npm run dev` with a valid Access JWT in `Cf-Access-Jwt-Assertion` and verify:
  - `/` renders the dashboard.
  - `/logout` renders the reused logout page with the owner username and Sign out link.
  - Owner name loads from `/api/auth/me`.
  - Existing accounts render with correct cents-to-dollars formatting using the currency symbol output (for example `$3,200.00`).
  - Existing transactions render in descending date order with correct sign/color (`+$2,500.00`, `-$4.50`, `$0.00`).
  - Empty states appear when the database has no accounts or transactions.
  - Sign out navigates to the Access logout redirect.
- [ ] Update `docs/frontend.md` to describe the new landing page, file structure, and data flow.
- [ ] Update `docs/architecture.md`, `docs/api.md`, `docs/frontend.md`, and `docs/deployment.md` website-route descriptions (they currently say `/` redirects to `/login` and describe `login.astro`).
- [ ] Update `README.md` feature/quick-start text if it still describes `/login` as the landing page.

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
- **Login page role:** decided: reuse the current login page as the logout page at `/logout`. The open implementation detail is whether `/login` should redirect to `/logout` or simply stop existing.
- **Currency formatting:** decided: use `Intl.NumberFormat` with `style: "currency"`, default symbol output (conventional look), `signDisplay: "exceptZero"`, explicit `en-US` locale, and a malformed-code fallback. The legacy code's simple `currency + amount.toFixed(2)` format is not used.
- **Transaction amount semantics:** decided: the transaction's `type` (`income` / `expense`) decides whether the UI displays `+` or `-`. The current codebase does not implement this field yet; the backend prerequisite changes are listed above. The old frontend colored by the sign of `amount`, which this plan replaces.
- **Future mobile work:** decided: the desktop sidebar becomes a bottom navigation bar on mobile. Therefore the navigation must be a shared, layout-agnostic item set from the start (same items, icons/labels, and active state), and the main content must leave bottom spacing so the fixed bar does not cover content. Final mobile visual polish remains deferred.
