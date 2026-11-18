# Grapevine API Documentation

## Base URL
All API endpoints are relative to `/api`.

## Website Routes
Routes outside `/api` serve the static frontend built by Astro and served from `dist/` through the Workers assets binding. The Worker redirects `/` to `/login`; the login page submits credentials to `POST /api/auth/login`.

## Authentication
Most endpoints require authentication via HTTP-only session cookies. After login or registration, a `session_id` cookie is set automatically.

---

## Auth Endpoints

### Register
```
POST /api/auth/register
Content-Type: application/json

{
  "username": "string (3-50 chars)",
  "password": "string (min 8 chars)"
}
```
**Response (201):**
```json
{
  "message": "User created successfully",
  "user": { "id": "uuid", "username": "string" }
}
```

### Login
```
POST /api/auth/login
Content-Type: application/json

{
  "username": "string",
  "password": "string"
}
```
**Response (200):**
```json
{
  "message": "Login successful",
  "user": { "id": "uuid", "username": "string" }
}
```

### Logout
```
POST /api/auth/logout
```
**Response (200):**
```json
{ "message": "Logged out successfully" }
```

### Get Current User
```
GET /api/auth/me
Authorization: Required (session cookie)
```
**Response (200):**
```json
{
  "user": { "id": "uuid", "username": "string" }
}
```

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
  "amount": number,
  "currency": "string (optional, default USD)",
  "description": "string (optional)",
  "status": "string (optional, default pending)",
  "date": "YYYY-MM-DD (optional, default today)"
}
```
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
  "amount": number (optional),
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
- `401` - Unauthorized (missing/invalid session)
- `403` - Forbidden (not owned by user)
- `404` - Not Found
- `409` - Conflict (e.g., duplicate username)
- `500` - Internal Server Error
