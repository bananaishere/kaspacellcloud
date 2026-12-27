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
