-- CSA Press Studio (csapress-db) D1 Schema
CREATE TABLE IF NOT EXISTS book_projects (
  id TEXT PRIMARY KEY,
  user_key TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  author TEXT,
  genre TEXT NOT NULL DEFAULT 'poetry',
  trim_size TEXT NOT NULL DEFAULT '5x8',
  project_json TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_book_projects_user ON book_projects(user_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS press_passes (
  license_key TEXT PRIMARY KEY,
  purchaser_email TEXT,
  tier TEXT NOT NULL,
  verified_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
