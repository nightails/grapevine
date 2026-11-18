-- name: AddAccount :one
INSERT INTO accounts (id, created_at, updated_at, name, type, balance, currency, user_id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)
RETURNING *;

-- name: GetAccountById :one
SELECT * FROM accounts WHERE id = ?;

-- name: GetAccountsByUserId :many
SELECT * FROM accounts WHERE user_id = ?;

-- name: RemoveAccountById :exec
DELETE FROM accounts WHERE id = ?;

-- name: RemoveAllAccounts :exec
DELETE FROM accounts;
