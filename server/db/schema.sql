CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  google_id TEXT UNIQUE,
  username TEXT UNIQUE,
  password_hash TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS master_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'other',
  creator_user_id INTEGER REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  item_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS master_list_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  master_list_id INTEGER NOT NULL REFERENCES master_lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lat REAL,
  lng REAL,
  country TEXT,
  city TEXT,
  geo_type TEXT,
  tags TEXT DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS user_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  master_list_id INTEGER NOT NULL REFERENCES master_lists(id) ON DELETE CASCADE,
  is_public INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, master_list_id)
);

CREATE TABLE IF NOT EXISTS user_list_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_list_id INTEGER NOT NULL REFERENCES user_lists(id) ON DELETE CASCADE,
  master_list_item_id INTEGER NOT NULL REFERENCES master_list_items(id) ON DELETE CASCADE,
  visited_at TEXT,
  notes TEXT,
  rating INTEGER CHECK(rating >= 1 AND rating <= 5),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_list_id, master_list_item_id)
);

CREATE INDEX IF NOT EXISTS idx_master_list_items_list ON master_list_items(master_list_id);
CREATE INDEX IF NOT EXISTS idx_user_lists_user ON user_lists(user_id);
CREATE INDEX IF NOT EXISTS idx_user_list_items_list ON user_list_items(user_list_id);
