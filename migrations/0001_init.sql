-- Applied 30 Nov 2026 to D1 database serious-straws (21798fa2-11dd-4b9a-80b2-39f044127127)
CREATE TABLE IF NOT EXISTS hats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Summer',
  description TEXT NOT NULL DEFAULT '',
  price_cents INTEGER,
  sizes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','sold_out','hidden')),
  featured INTEGER NOT NULL DEFAULT 0,
  for_sale_online INTEGER NOT NULL DEFAULT 0,
  stock INTEGER,
  art TEXT,
  tile_colour TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hat_id INTEGER NOT NULL REFERENCES hats(id) ON DELETE CASCADE,
  large_key TEXT NOT NULL,
  thumb_key TEXT NOT NULL,
  width INTEGER, height INTEGER,
  alt TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_hats_status ON hats(status, featured, sort);
CREATE INDEX IF NOT EXISTS idx_photos_hat ON photos(hat_id, position);
