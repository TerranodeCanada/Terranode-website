-- Only the owner workspace reads these encrypted working copies. Source
-- references are opaque fingerprints, never Gmail message bodies or IDs.
CREATE TABLE IF NOT EXISTS bd_letters (
  id uuid PRIMARY KEY,
  version integer NOT NULL,
  source_key text UNIQUE,
  envelope text NOT NULL,
  contents text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','sending','sent')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
