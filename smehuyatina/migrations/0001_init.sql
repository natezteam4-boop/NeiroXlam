CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  plan TEXT NOT NULL DEFAULT 'free',
  premium_until INTEGER NOT NULL DEFAULT 0,
  tone TEXT NOT NULL DEFAULT 'meme',
  memory_on INTEGER NOT NULL DEFAULT 1,
  msg_count INTEGER NOT NULL DEFAULT 0,
  sub_charge_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  name TEXT,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_messages_chat ON messages(chat_id, id);

CREATE TABLE facts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  fact TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_facts_user ON facts(user_id, id);

CREATE TABLE usage (
  owner_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  out_chars INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_id, day)
);

CREATE TABLE groups (
  chat_id INTEGER PRIMARY KEY,
  title TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL DEFAULT 'mention',
  cooldown INTEGER NOT NULL DEFAULT 30,
  updated_at INTEGER NOT NULL
);

CREATE TABLE payments (
  charge_id TEXT PRIMARY KEY,
  provider_charge_id TEXT,
  user_id INTEGER NOT NULL,
  payload TEXT NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  is_recurring INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL DEFAULT 0,
  activated INTEGER NOT NULL DEFAULT 0,
  refunded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_payments_user ON payments(user_id);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE processed_updates (
  update_id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL
);
