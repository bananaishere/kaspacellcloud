CREATE TABLE IF NOT EXISTS pay_sessions (
  id TEXT PRIMARY KEY,
  merchant_address TEXT NOT NULL,
  amount_sompi TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  delivery_type TEXT NOT NULL,
  delivery_value TEXT NOT NULL,
  payload TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  txid TEXT UNIQUE,
  confirmations INTEGER NOT NULL DEFAULT 0,
  paid_sompi TEXT,
  reason TEXT,
  watcher TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  confirmed_at INTEGER,
  checked_at INTEGER
);

CREATE INDEX IF NOT EXISTS pay_sessions_created ON pay_sessions(created_at DESC);
