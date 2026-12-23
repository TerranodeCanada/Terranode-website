-- Reserve an ID before creating anything in Drive. A timed-out upload can
-- be retried using that same ID, including after a restart.
CREATE TABLE IF NOT EXISTS drive_items (
  item_key text PRIMARY KEY,
  file_id text UNIQUE NOT NULL,
  fingerprint text,
  content_hash text
);
CREATE TABLE IF NOT EXISTS drive_sync (
  id integer PRIMARY KEY CHECK (id=1),
  revision integer, synced_at timestamptz,
  worker text, lease_until timestamptz
);
INSERT INTO drive_sync(id) VALUES(1) ON CONFLICT DO NOTHING;
