-- One Terranode workspace. Lock the revision before reading or applying a change.
CREATE TABLE IF NOT EXISTS workspace (
  id integer PRIMARY KEY CHECK (id = 1), revision integer NOT NULL DEFAULT 0
);
INSERT INTO workspace(id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS contacts (
  id text PRIMARY KEY, position integer NOT NULL, body jsonb NOT NULL CHECK (body->>'id' = id)
);
CREATE TABLE IF NOT EXISTS projects (
  id text PRIMARY KEY, position integer NOT NULL, body jsonb NOT NULL CHECK (body->>'id' = id),
  client_id text NOT NULL REFERENCES contacts
);
CREATE TABLE IF NOT EXISTS entries (
  id text PRIMARY KEY, position integer NOT NULL, body jsonb NOT NULL CHECK (body->>'id' = id)
);

CREATE TABLE IF NOT EXISTS accounts (
  id text PRIMARY KEY, person text NOT NULL, profile text NOT NULL REFERENCES contacts,
  kind text NOT NULL CHECK (kind IN ('client','vendor')), email text NOT NULL,
  state text NOT NULL CHECK (state IN ('pending','active','suspended','revoked')),
  until_day text NOT NULL, issuer text, subject text,
  CHECK (state NOT IN ('active','suspended') OR (issuer IS NOT NULL AND subject IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS current_person ON accounts(person) WHERE state <> 'revoked';
CREATE UNIQUE INDEX IF NOT EXISTS current_principal ON accounts(issuer,subject,kind) WHERE state <> 'revoked';
CREATE UNIQUE INDEX IF NOT EXISTS current_mail ON accounts(email,kind) WHERE state <> 'revoked';
CREATE TABLE IF NOT EXISTS grants (
  project text NOT NULL REFERENCES projects, account text NOT NULL REFERENCES accounts,
  last_day text NOT NULL, quotes boolean NOT NULL, invoices boolean NOT NULL,
  decide boolean NOT NULL CHECK (NOT decide OR quotes), PRIMARY KEY(project,account)
);
CREATE TABLE IF NOT EXISTS invitations (
  account text PRIMARY KEY REFERENCES accounts, digest text UNIQUE NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS quotes (
  project text NOT NULL REFERENCES projects, ref text NOT NULL, snapshot jsonb NOT NULL,
  issued_by text NOT NULL, issued_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL CHECK (status IN ('Pending','Accepted','Declined','Superseded')),
  decided_by text REFERENCES accounts, decided_at timestamptz, decided_day text,
  PRIMARY KEY(project,ref), CHECK (snapshot->>'ref' = ref),
  CHECK ((status IN ('Accepted','Declined')) = (decided_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS signed_project ON quotes(project) WHERE status='Accepted';
CREATE TABLE IF NOT EXISTS audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL, action text NOT NULL, resource text NOT NULL, revision integer NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest text PRIMARY KEY, audience text NOT NULL CHECK (audience IN ('owner','portal')),
  principal jsonb NOT NULL, expires bigint NOT NULL, last_seen bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS logins (
  digest text PRIMARY KEY, flow jsonb NOT NULL, expires bigint NOT NULL
);
