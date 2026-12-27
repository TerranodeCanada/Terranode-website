-- One active invitation per recipient and revision. Removing a project grant
-- also removes the invitation and any temporary read session.
CREATE TABLE IF NOT EXISTS quote_links (
  digest text PRIMARY KEY, project text NOT NULL, ref text NOT NULL, account text NOT NULL,
  choices jsonb NOT NULL, sender text NOT NULL, last_day text NOT NULL,
  proof text, sent bigint, failures int NOT NULL DEFAULT 0,
  reader text, expires bigint,
  FOREIGN KEY(project,ref) REFERENCES quotes(project,ref) ON DELETE CASCADE,
  FOREIGN KEY(project,account) REFERENCES grants(project,account) ON DELETE CASCADE,
  UNIQUE(project,ref,account)
);
CREATE INDEX IF NOT EXISTS quote_activity ON audit (resource,actor,at) WHERE action='proposal.view';
