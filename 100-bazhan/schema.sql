-- Людина = її номер у Telegram. Імен і телефонів не зберігаємо.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  tz TEXT NOT NULL DEFAULT 'Europe/Kyiv',
  remind INTEGER NOT NULL DEFAULT 1,
  day INTEGER NOT NULL DEFAULT 0,      -- 0 = неділя
  hour INTEGER NOT NULL DEFAULT 19,
  next_at INTEGER,                     -- коли надіслати наступне нагадування
  blocked INTEGER NOT NULL DEFAULT 0,
  made INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS users_due ON users (next_at) WHERE remind = 1 AND blocked = 0;

CREATE TABLE IF NOT EXISTS wishes (
  user INTEGER NOT NULL,
  id TEXT NOT NULL,
  n INTEGER NOT NULL,                  -- номер на полотні, 1..100
  text TEXT NOT NULL,
  thread TEXT NOT NULL,
  pic TEXT,
  made INTEGER NOT NULL,
  done INTEGER,
  why TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  near INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user, id)
) WITHOUT ROWID;

-- Полотно для нагадування (одне на людину) і листівки (живуть добу).
CREATE TABLE IF NOT EXISTS images (
  token TEXT PRIMARY KEY,
  user INTEGER NOT NULL,
  kind TEXT NOT NULL,
  mark TEXT NOT NULL DEFAULT '',
  data BLOB NOT NULL,
  made INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS images_user ON images (user, kind);

CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
