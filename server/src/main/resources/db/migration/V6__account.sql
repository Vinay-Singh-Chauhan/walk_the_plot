-- Optional accounts (phase 5). Google's account ID is the only thing kept about the person: no name,
-- email or photo. No walk or report row points here.

CREATE TABLE account (
  id          uuid PRIMARY KEY,
  google_sub  varchar(255) NOT NULL UNIQUE,
  height_cm   smallint CHECK (height_cm BETWEEN 100 AND 230),
  created_at  timestamptz NOT NULL
);

CREATE TABLE account_session (
  token_hash  bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  account_id  uuid NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL
);
CREATE INDEX account_session_account ON account_session (account_id);
CREATE INDEX account_session_expires_at ON account_session (expires_at);
