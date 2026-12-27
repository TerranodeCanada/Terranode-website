-- Form inquiries keep their entry. Project conversations have no synthetic
-- form and cannot be reassigned by editing a name or changing an email.
ALTER TABLE website_requests ADD COLUMN IF NOT EXISTS project text REFERENCES projects ON DELETE CASCADE;
ALTER TABLE website_requests ADD COLUMN IF NOT EXISTS account text REFERENCES accounts;
ALTER TABLE website_requests ALTER COLUMN entry DROP NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='inquiry_source' AND conrelid='website_requests'::regclass) THEN
    ALTER TABLE website_requests ADD CONSTRAINT inquiry_source CHECK (
      (project IS NULL AND account IS NULL AND entry IS NOT NULL) OR
      (project IS NOT NULL AND account IS NOT NULL AND entry IS NULL AND kind='enquiry')
    );
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS website_project_threads ON website_requests(project,profile,account,email);
CREATE INDEX IF NOT EXISTS thread_order ON website_messages(request,created_at,id);
