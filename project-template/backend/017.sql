-- Private, version-pinned copies of approved outreach PDFs. Never cache uploads or client files.
CREATE TABLE IF NOT EXISTS bd_decks (
  key text PRIMARY KEY, digest text NOT NULL, content bytea NOT NULL
    CHECK (octet_length(content) BETWEEN 1 AND 10485760)
);
-- A missing Gmail ID after a reserved write means the outcome needs checking in Gmail.
CREATE TABLE IF NOT EXISTS bd_compositions (
  id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(),
  draft text UNIQUE, thread text, version text, subject text, busy boolean NOT NULL DEFAULT true
);
