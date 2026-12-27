-- Portal credentials belong to one invited contact in one role.
CREATE TABLE IF NOT EXISTS portal_passkeys (
  account text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  credential_id text UNIQUE NOT NULL,
  public_key text NOT NULL,
  counter bigint NOT NULL CHECK (counter >= 0),
  enrolled_at timestamptz NOT NULL DEFAULT now()
);
