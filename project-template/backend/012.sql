-- Only the staging owner can start a rehearsal. The IDs and initial data
-- come from the server, never from a browser-supplied cleanup list.
CREATE TABLE IF NOT EXISTS drive_rehearsal (
  id integer PRIMARY KEY CHECK (id=1),
  project text NOT NULL REFERENCES projects(id),
  sample jsonb NOT NULL,
  edition integer NOT NULL DEFAULT 1,
  proposal text,
  file_version text
);
