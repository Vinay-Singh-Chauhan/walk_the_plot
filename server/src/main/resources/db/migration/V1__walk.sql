-- Walks and their answers (technical-solution.md, "Database"). Reports live in V2 (report module) and
-- point here with ON DELETE SET NULL, so deleting an unfinished walk never deletes a confirmed report.

CREATE TABLE walk (
  id              uuid PRIMARY KEY,
  token_hash      bytea NOT NULL UNIQUE,
  pack_id         varchar(80) NOT NULL,
  pack_version    integer NOT NULL,
  language        varchar(16) NOT NULL,
  is_demo         boolean NOT NULL DEFAULT false,
  started_at      timestamptz NOT NULL,
  ended_at        timestamptz,
  steps           integer NOT NULL DEFAULT 0 CHECK (steps >= 0),
  active_seconds  integer NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
  version         bigint NOT NULL DEFAULT 0
);

CREATE TABLE answer (
  id                uuid PRIMARY KEY,
  walk_id           uuid NOT NULL REFERENCES walk(id) ON DELETE CASCADE,
  client_answer_id  uuid NOT NULL,
  beat_id           varchar(40) NOT NULL,
  source            varchar(8) NOT NULL CHECK (source IN ('VOICE', 'TAP')),
  outcome           varchar(16) NOT NULL CHECK (
                      outcome IN ('PROBLEM', 'CLEAR', 'UNCLEAR', 'NEEDS_TAP', 'STOP')),
  transcript        varchar(1000),
  result            jsonb NOT NULL,
  accepted          boolean NOT NULL,
  created_at        timestamptz NOT NULL,
  UNIQUE (walk_id, client_answer_id)
);

-- The first accepted answer for a question wins, even when two requests arrive together.
CREATE UNIQUE INDEX one_accepted_answer_per_question
  ON answer (walk_id, beat_id) WHERE accepted;

-- Retention jobs: unfinished walks after 24 hours, transcripts after 7 days.
CREATE INDEX walk_unfinished_started_at ON walk (started_at) WHERE ended_at IS NULL;
CREATE INDEX answer_with_transcript_created_at ON answer (created_at) WHERE transcript IS NOT NULL;
