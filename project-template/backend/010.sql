-- Website intake has its own limited sessions. Verification never grants project access.
CREATE TABLE IF NOT EXISTS website_challenges (
  digest text PRIMARY KEY, email text NOT NULL, proof text NOT NULL,
  payload jsonb, failures integer NOT NULL DEFAULT 0, expires bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS website_sessions (
  digest text PRIMARY KEY, email text NOT NULL, expires bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS website_requests (
  id text PRIMARY KEY, email text NOT NULL, profile text NOT NULL REFERENCES contacts,
  entry text NOT NULL, kind text NOT NULL CHECK(kind IN ('enquiry','vendor','change')),
  fields jsonb NOT NULL, notice text NOT NULL DEFAULT 'portal', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS website_requests_email ON website_requests(email,created_at);
CREATE TABLE IF NOT EXISTS website_messages (
  id text PRIMARY KEY, request text NOT NULL REFERENCES website_requests ON DELETE CASCADE,
  author text NOT NULL CHECK(author IN ('visitor','owner')), body text NOT NULL,
  delivery text NOT NULL DEFAULT 'portal', created_at timestamptz NOT NULL DEFAULT now()
);
