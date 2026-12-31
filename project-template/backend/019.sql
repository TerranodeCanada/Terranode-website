-- Team-only views and short-lived editor reservations. No messages or drafts.
ALTER TABLE bd_state ADD COLUMN IF NOT EXISTS saved_views jsonb NOT NULL DEFAULT '[]';
CREATE TABLE IF NOT EXISTS bd_editors (
  thread text PRIMARY KEY, token text NOT NULL UNIQUE, expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS bd_contact_activity ON bd_activity(resource,revision DESC);
