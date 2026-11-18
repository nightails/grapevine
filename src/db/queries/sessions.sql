-- name: AddSession :one
INSERT INTO sessions (id, user_id, created_at, expires_at)
VALUES (?, ?, ?, ?)
RETURNING *;

-- name: GetSessionById :one
SELECT * FROM sessions WHERE id = ?;

-- name: RemoveSessionById :exec
DELETE FROM sessions WHERE id = ?;

-- name: RemoveExpiredSessions :exec
DELETE FROM sessions WHERE expires_at < ?;
