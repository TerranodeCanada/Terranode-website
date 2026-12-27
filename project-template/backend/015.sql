-- Private, single-tenant rehearsal. No grant or portal projection references these rows.
CREATE TABLE IF NOT EXISTS bd_state (
  id smallint PRIMARY KEY CHECK (id=1), revision integer NOT NULL DEFAULT 0,
  sheet text, sync jsonb NOT NULL DEFAULT '{}', last_sync timestamptz, problem text,
  reminder_days smallint NOT NULL DEFAULT 7 CHECK(reminder_days BETWEEN 1 AND 30)
);
INSERT INTO bd_state(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS bd_relationships (
  id text PRIMARY KEY, source_key text NOT NULL UNIQUE, body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bd_opportunities (
  id text PRIMARY KEY, relationship text NOT NULL REFERENCES bd_relationships,
  client text REFERENCES contacts(id), project text UNIQUE REFERENCES projects(id),
  body jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bd_suppressions (
  address_key text PRIMARY KEY, reason text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bd_activity (
  request_key text PRIMARY KEY, request_hash text NOT NULL, actor text NOT NULL, action text NOT NULL,
  resource text NOT NULL, revision integer NOT NULL UNIQUE, details jsonb NOT NULL DEFAULT '{}',
  recorded_at timestamptz NOT NULL DEFAULT now()
);
