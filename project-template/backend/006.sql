-- One owner-approved, encrypted Drive renewal credential for this staging
-- database. Neither short-lived access tokens nor encryption keys belong here.
CREATE TABLE IF NOT EXISTS drive_grant (
  id integer PRIMARY KEY CHECK (id=1) REFERENCES owner_passkey(id),
  version text NOT NULL UNIQUE,
  sealed text NOT NULL,
  connected_at timestamptz NOT NULL DEFAULT now(),
  renewed_at timestamptz
);
