-- Class sign-ups. For now this is a registration / waitlist.
-- If the class later takes payment (Stripe), add payment columns in a new migration.
CREATE TABLE IF NOT EXISTS class_signups (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  parish      TEXT,
  heard_from  TEXT,
  message     TEXT,
  status      TEXT NOT NULL DEFAULT 'waitlist',  -- waitlist | registered | cancelled
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  user_agent  TEXT,
  ip_country  TEXT
);
CREATE INDEX IF NOT EXISTS idx_class_signups_email ON class_signups(email);
CREATE INDEX IF NOT EXISTS idx_class_signups_created ON class_signups(created_at);

-- Speaking engagement inquiries.
CREATE TABLE IF NOT EXISTS speaking_inquiries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT,
  organization  TEXT NOT NULL,
  event_type    TEXT,
  event_date    TEXT,
  location      TEXT,
  audience_size TEXT,
  message       TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'new',     -- new | contacted | booked | declined
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  user_agent    TEXT,
  ip_country    TEXT
);
CREATE INDEX IF NOT EXISTS idx_speaking_created ON speaking_inquiries(created_at);

-- General contact messages.
CREATE TABLE IF NOT EXISTS contact_messages (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  subject     TEXT,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new',       -- new | replied
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  user_agent  TEXT,
  ip_country  TEXT
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages(created_at);
