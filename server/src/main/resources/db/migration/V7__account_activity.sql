-- Daily records and solved cases of a signed-in walker (phase 5). Counts only: no location, route or
-- time of day. Everything goes when the account is deleted.

-- One row per device and day, so devices add up and a repeated upload changes nothing.
CREATE TABLE account_day (
  account_id            uuid NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  device_id             uuid NOT NULL,
  date                  date NOT NULL,
  steps                 integer NOT NULL CHECK (steps BETWEEN 0 AND 345600),
  active_seconds        integer NOT NULL CHECK (active_seconds BETWEEN 0 AND 86400),
  walks                 integer NOT NULL CHECK (walks BETWEEN 0 AND 1000),
  cases_solved          integer NOT NULL CHECK (cases_solved BETWEEN 0 AND 1000),
  longest_walk_seconds  integer NOT NULL CHECK (longest_walk_seconds BETWEEN 0 AND 86400),
  PRIMARY KEY (account_id, device_id, date)
);
CREATE INDEX account_day_by_date ON account_day (account_id, date);

CREATE TABLE account_case (
  account_id  uuid NOT NULL REFERENCES account(id) ON DELETE CASCADE,
  case_id     varchar(60) NOT NULL,
  PRIMARY KEY (account_id, case_id)
);
