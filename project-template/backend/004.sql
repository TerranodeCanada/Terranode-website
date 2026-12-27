-- Hold only the outcome for the current invitation, never the URL or code.
ALTER TABLE invitations ADD COLUMN IF NOT EXISTS delivery text NOT NULL DEFAULT 'manual'
  CHECK (delivery IN ('manual','requested','sent','failed','unknown'));
