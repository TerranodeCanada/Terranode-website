-- Owner-managed details are shared across projects. Only new invoices copy them.
CREATE TABLE IF NOT EXISTS invoice_settings (
  id integer PRIMARY KEY CHECK (id=1),
  body jsonb NOT NULL CHECK (jsonb_typeof(body)='object')
);
