-- An explicit owner opt-in per staging project. Keep each edition private.
CREATE TABLE IF NOT EXISTS drive_masters (
  project text PRIMARY KEY REFERENCES projects,
  edition integer NOT NULL DEFAULT 0,
  source_hash text,
  file_id text UNIQUE,
  layout jsonb,
  file_version text,
  pending jsonb,
  consumed text,
  problem text
);
