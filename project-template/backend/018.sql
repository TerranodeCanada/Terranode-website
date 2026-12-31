-- Derived from the same linked Gmail metadata. No bodies, addresses or extra grants.
ALTER TABLE business_threads ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE business_threads ADD COLUMN IF NOT EXISTS can_remind boolean NOT NULL DEFAULT false;
ALTER TABLE business_threads ADD COLUMN IF NOT EXISTS signal text;
CREATE INDEX IF NOT EXISTS bd_focus_history ON bd_activity(resource,revision DESC) WHERE action='focus';
