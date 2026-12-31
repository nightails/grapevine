-- Add transaction type so direction (+/-) is explicit instead of encoded in the amount sign.
-- Existing rows are backfilled from the sign of amount:
--   amount > 0  -> income
--   amount <= 0 -> expense
-- Amounts are then normalized to non-negative cent values; type carries the direction.
ALTER TABLE transactions
ADD COLUMN type TEXT NOT NULL DEFAULT 'expense'
CHECK (type IN ('income', 'expense'));

UPDATE transactions
SET type = CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END;

UPDATE transactions
SET amount = ABS(amount);
