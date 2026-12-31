-- name: AddTransaction :one
INSERT INTO transactions (id, created_at, updated_at, user_id, account_id, amount, type, currency, description, status, date)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
RETURNING *;

-- name: GetAllTransactions :many
SELECT * FROM transactions;

-- name: GetTransactionsByUserId :many
SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC;

-- name: GetTransactionById :one
SELECT * FROM transactions WHERE id = ?;

-- name: UpdateTransactionById :exec
UPDATE transactions
SET
    updated_at = ?,
    amount = ?,
    type = ?,
    description = ?,
    status = ?,
    date = ?
WHERE id = ?;

-- name: RemoveTransactionById :exec
DELETE FROM transactions WHERE id = ?;

-- name: RemoveAllTransactions :exec
DELETE FROM transactions;
