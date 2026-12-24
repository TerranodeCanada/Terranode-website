-- A Google identity is pinned to an existing, owner-invited portal account.
-- The account's original portal subject remains stable for older sessions.
CREATE TABLE IF NOT EXISTS portal_google (
  account text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  subject text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('client','vendor')),
  UNIQUE(subject,kind)
);
