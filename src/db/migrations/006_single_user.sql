-- 006_single_user.sql
-- Seed the single owner user used for data ownership.
-- The password value is disabled: authentication is handled by Cloudflare Access.
INSERT INTO users (id, created_at, updated_at, username, password)
SELECT '11111111-1111-1111-1111-111111111111',
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
       'owner',
       'disabled'
WHERE NOT EXISTS (SELECT 1 FROM users);

-- Enforce the single-user invariant.
CREATE TRIGGER IF NOT EXISTS users_single_row
BEFORE INSERT ON users
WHEN (SELECT COUNT(*) FROM users) >= 1
BEGIN
  SELECT RAISE(ABORT, 'only one user is allowed');
END;
