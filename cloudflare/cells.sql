-- D1 schema for the KaspaCell Cloud catalog + archive.
-- wrangler d1 execute cellcloud-cells --remote --file=cloudflare/cells.sql
CREATE TABLE IF NOT EXISTS cells (
  txid TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  cells INTEGER NOT NULL,
  fee_sompi TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  archived INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_cells_owner ON cells(owner, created_at DESC);

CREATE TABLE IF NOT EXISTS txs (
  txid TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Monthly plan (prepaid 30 days, bound to the wallet address) and payment audit trail.
CREATE TABLE IF NOT EXISTS subscriptions (
  owner TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  last_txid TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  txid TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount_sompi TEXT NOT NULL,
  days INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
