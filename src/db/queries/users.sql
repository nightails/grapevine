-- name: AddUser :one
INSERT INTO users (id, created_at, updated_at, username, password)
VALUES (?, ?, ?, ?, ?)
RETURNING *;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = ?;

-- name: GetUserByUsername :one
SELECT * FROM users WHERE username = ?;

-- name: UpdateUserByID :exec
UPDATE users
SET
    updated_at = ?,
    password = ?
WHERE id = ?;

-- name: RemoveUserByID :exec
DELETE FROM users WHERE id = ?;

-- name: RemoveAllUsers :exec
DELETE FROM users;
