# Grapevine API Documentation

## Base URL
All API endpoints are relative to `/api`.

## Website Routes
Routes outside `/api` serve the static frontend built by Astro and served from `dist/` through the Workers assets binding. `/` serves the main dashboard shell, `/logout` shows the currently authenticated owner and a sign-out link, and `/login` redirects to `/`.

## Authentication
All `/api/*` endpoints are protected by Cloudflare Access. A request must pass through Cloudflare Access and include a valid `Cf-Access-Jwt-Assertion` JWT header. The Worker validates the JWT signature, issuer, audience, and expiry, checks that the token email matches `OWNER_EMAIL`, and maps the request to the single seeded `OWNER_USER_ID`. There is no in-app registration, login, password storage, or session cookie.

Local development does not have an Access edge in front of `cf dev`; supply a real Access JWT from `cloudflared access token -app=...` in the `Cf-Access-Jwt-Assertion` header.

---

## Auth Endpoints

### Get Current User
```
GET /api/auth/me
Authorization: Required (Cloudflare Access JWT)
```
**Response (200):**
```json
{
  "user": { "id": "uuid", "username": "string" }
}
```

### Logout
```
GET /api/auth/logout
Authorization: Required (Cloudflare Access JWT)
```
Redirects to the Cloudflare Access logout URL (`/cdn-cgi/access/logout` on the configured team domain).

---

## Account Endpoints

### List Accounts
```
GET /api/accounts
Authorization: Required
```
**Response (200):**
```json
{
  "accounts": [
    {
      "id": "uuid",
      "name": "string",
      "type": "string",
      "balance": number,
      "currency": "string",
      "user_id": "uuid"
    }
  ]
}
```

### Create Account
```
POST /api/accounts
Authorization: Required
Content-Type: application/json

{
  "name": "string",
  "type": "string (checking|savings|credit|cash)",
  "balance": number (optional, default 0),
  "currency": "string"
}
```
**Response (201):**
```json
{ "account": { ... } }
```

### Delete Account
```
DELETE /api/accounts/:id
Authorization: Required
```
**Response (200):**
```json
{ "message": "Account deleted successfully" }
```

---

## Transaction Endpoints

### List Transactions
```
GET /api/transactions?account_id=uuid
Authorization: Required
```
**Response (200):**
```json
{
  "transactions": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "account_id": "uuid",
      "amount": number,
      "type": "income | expense",
      "currency": "string",
      "description": "string",
      "status": "string",
      "date": "YYYY-MM-DD"
    }
  ]
}
```

### Create Transaction
```
POST /api/transactions
Authorization: Required
Content-Type: application/json

{
  "account_id": "uuid",
  "amount": number (required, non-negative integer in cents),
  "type": "string (required: income | expense)",
  "currency": "string (optional, default USD)",
  "description": "string (optional)",
  "status": "string (optional, default pending)",
  "date": "YYYY-MM-DD (optional, default today)"
}
```
`amount` is stored as a non-negative integer in cents; `type` carries the direction (`income` is displayed as `+`, `expense` as `-`). The API returns `400` if `amount` is negative or not an integer, or if `type` is missing or not `income`/`expense`.

**Response (201):**
```json
{ "transaction": { ... } }
```

### Get Transaction
```
GET /api/transactions/:id
Authorization: Required
```
**Response (200):**
```json
{ "transaction": { ... } }
```

### Update Transaction
```
PUT /api/transactions/:id
Authorization: Required
Content-Type: application/json

{
  "amount": number (optional, non-negative integer in cents),
  "type": "string (optional: income | expense)",
  "description": "string (optional)",
  "status": "string (optional)",
  "date": "YYYY-MM-DD (optional)"
}
```
**Response (200):**
```json
{ "message": "Transaction updated successfully" }
```

### Delete Transaction
```
DELETE /api/transactions/:id
Authorization: Required
```
**Response (200):**
```json
{ "message": "Transaction deleted successfully" }
```

---

## Error Responses

All endpoints return JSON error responses:
```json
{ "error": "Error description" }
```

Common status codes:
- `400` - Bad Request (validation error)
- `401` - Unauthorized (missing or invalid Cloudflare Access JWT)
- `403` - Forbidden (JWT email does not match the owner)
- `403` - Forbidden (not owned by user)
- `404` - Not Found
- `500` - Internal Server Error (including missing Access configuration, or an owner row that is not in `users`)
