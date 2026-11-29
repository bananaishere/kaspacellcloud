CREATE TABLE IF NOT EXISTS publication_links (
  code TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  target TEXT NOT NULL,
  publication_key TEXT NOT NULL
);
