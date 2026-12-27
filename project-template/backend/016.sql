-- A distinct authorization for owner-only Business Development. No portal joins.
CREATE TABLE IF NOT EXISTS business_grant (
  id integer PRIMARY KEY CHECK (id=1) REFERENCES owner_passkey(id),
  version text NOT NULL UNIQUE, sealed text NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT now(), renewed_at timestamptz
);
CREATE TABLE IF NOT EXISTS business_threads (
  id text PRIMARY KEY, title text NOT NULL, thread text NOT NULL UNIQUE,
  original text UNIQUE, subject text NOT NULL, checked timestamptz,
  reply_at timestamptz, held text, issue text, last_event text,
  next_check timestamptz NOT NULL DEFAULT now(), failures int NOT NULL DEFAULT 0,
  lease text, draft text UNIQUE, version text, busy text
);
CREATE TABLE IF NOT EXISTS staging_handover (
  id integer PRIMARY KEY CHECK (id=1), before_state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), directory jsonb NOT NULL
);
