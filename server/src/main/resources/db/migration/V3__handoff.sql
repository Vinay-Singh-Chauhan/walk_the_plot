-- Handoff links (X6, P1): a one-use code that opens a walk on another device. Only hashes are
-- stored: SHA-256 of the code, and of the read-only token issued when the code is redeemed.

CREATE TABLE handoff (
  id               uuid PRIMARY KEY,
  walk_id          uuid NOT NULL REFERENCES walk(id) ON DELETE CASCADE,
  code_hash        bytea NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32),
  created_at       timestamptz NOT NULL,
  expires_at       timestamptz NOT NULL,
  redeemed_at      timestamptz,
  revoked_at       timestamptz,
  read_token_hash  bytea UNIQUE CHECK (read_token_hash IS NULL OR octet_length(read_token_hash) = 32),
  CHECK (expires_at > created_at),
  CHECK (expires_at <= created_at + interval '24 hours'),
  CHECK ((redeemed_at IS NULL) = (read_token_hash IS NULL))
);
CREATE INDEX handoff_walk ON handoff (walk_id);
CREATE INDEX handoff_expires_at ON handoff (expires_at);
