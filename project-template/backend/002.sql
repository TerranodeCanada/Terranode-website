-- One enrolled owner for the staging service. No private key or Google token.
CREATE TABLE IF NOT EXISTS owner_passkey (
  id integer PRIMARY KEY CHECK (id = 1),
  subject text NOT NULL,
  credential_id text NOT NULL,
  public_key text NOT NULL,
  user_handle text NOT NULL,
  counter bigint NOT NULL CHECK (counter >= 0),
  enrolled_at timestamptz NOT NULL DEFAULT now()
);
