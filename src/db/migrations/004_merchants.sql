-- 004_merchants.sql
CREATE TABLE IF NOT EXISTS merchants (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    name TEXT NOT NULL
);
