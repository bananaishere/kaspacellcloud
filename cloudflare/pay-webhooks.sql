ALTER TABLE pay_sessions ADD COLUMN webhook_url TEXT;
ALTER TABLE pay_sessions ADD COLUMN webhook_sent_at INTEGER;
ALTER TABLE pay_sessions ADD COLUMN webhook_attempts INTEGER NOT NULL DEFAULT 0;
