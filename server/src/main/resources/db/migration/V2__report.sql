-- Street reports (PRD "Database"). Runs after V1 (walk, answer).
-- A report outlives its walk: erasing the walk keeps a confirmed report but removes the link.

CREATE TABLE report (
  id          uuid PRIMARY KEY,
  walk_id     uuid REFERENCES walk(id) ON DELETE SET NULL,
  answer_id   uuid REFERENCES answer(id) ON DELETE SET NULL,
  is_demo     boolean NOT NULL,
  type        varchar(16) NOT NULL CHECK (type IN ('POTHOLE', 'GARBAGE', 'STREETLIGHT')),
  lat         double precision CHECK (lat BETWEEN -90 AND 90),
  lng         double precision CHECK (lng BETWEEN -180 AND 180),
  accuracy_m  real CHECK (accuracy_m >= 0),
  note        varchar(300),
  status      varchar(12) NOT NULL CHECK (status IN ('DRAFT', 'CONFIRMED', 'FIXED', 'DELETED')),
  created_at  timestamptz NOT NULL,
  version     bigint NOT NULL DEFAULT 0,
  CHECK (status NOT IN ('CONFIRMED', 'FIXED') OR (lat IS NOT NULL AND lng IS NOT NULL)),
  UNIQUE (answer_id, type)
);
CREATE INDEX public_report_area
  ON report (lat, lng) WHERE status IN ('CONFIRMED', 'FIXED') AND NOT is_demo;

-- Not in the PRD sketch: the walk summary and ON DELETE SET NULL look reports up by walk.
CREATE INDEX report_walk ON report (walk_id);
