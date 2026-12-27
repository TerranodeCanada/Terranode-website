-- This grant has its own scope, key context and lifecycle. The owner may
-- disconnect Gmail without touching the existing Drive renewal credential.
CREATE TABLE IF NOT EXISTS gmail_grant (
  id integer PRIMARY KEY CHECK (id=1) REFERENCES owner_passkey(id),
  version text NOT NULL UNIQUE,
  sealed text NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT now(),
  renewed_at timestamptz
);

-- Keep existing private links usable across rolling deploys. Never retain
-- the browser session digest as the sender of a background code.
ALTER TABLE quote_links ALTER COLUMN sender SET DEFAULT 'gmail';
UPDATE quote_links SET sender='gmail' WHERE sender<>'gmail';
