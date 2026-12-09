-- Merchant self-service for KaspaCell Pay.
-- Run once on the cellcloud-pay D1 database:
--   npx wrangler d1 execute cellcloud-pay --remote --file cloudflare/pay-merchants.sql

CREATE TABLE IF NOT EXISTS pay_merchants (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  name TEXT NOT NULL,
  api_key_hash TEXT,
  api_key_hint TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pay_merchant_challenges (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL,
  public_key TEXT NOT NULL,
  message TEXT NOT NULL,
  origin TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE IF NOT EXISTS pay_merchant_tokens (
  token_hash TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS pay_merchant_challenges_expiry
  ON pay_merchant_challenges(expires_at);

CREATE INDEX IF NOT EXISTS pay_merchant_tokens_merchant
  ON pay_merchant_tokens(merchant_id);

ALTER TABLE pay_sessions ADD COLUMN merchant_id TEXT;
ALTER TABLE pay_sessions ADD COLUMN merchant_name TEXT;

CREATE INDEX IF NOT EXISTS pay_sessions_merchant
  ON pay_sessions(merchant_id, created_at);
