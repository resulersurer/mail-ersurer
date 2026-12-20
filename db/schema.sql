CREATE SCHEMA IF NOT EXISTS career_private;
REVOKE ALL ON SCHEMA career_private FROM PUBLIC;
CREATE TABLE IF NOT EXISTS career_private.board (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  revision integer NOT NULL DEFAULT 0,
  entries jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(entries) = 'array')
);
REVOKE ALL ON career_private.board FROM PUBLIC;
ALTER TABLE career_private.board ENABLE ROW LEVEL SECURITY;
