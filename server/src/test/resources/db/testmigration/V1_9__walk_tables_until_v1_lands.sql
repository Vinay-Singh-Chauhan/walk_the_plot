-- TEST ONLY. Minimal walk and answer tables (PRD "Database") so V2__report.sql and V3__handoff.sql
-- can run in Testcontainers before the walk module's V1 migration is on main. Once V1 exists this
-- is a no-op (IF NOT EXISTS); delete this file and src/test/resources/config/application.yaml then.

CREATE TABLE IF NOT EXISTS walk (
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

CREATE TABLE IF NOT EXISTS answer (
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
