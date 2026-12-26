-- Multiple items / cart support for cellPay sessions.
-- Run once on the cellcloud-pay D1 database:
--   npx wrangler d1 execute cellcloud-pay --remote --file cloudflare/pay-items.sql

ALTER TABLE pay_sessions ADD COLUMN items_json TEXT;
