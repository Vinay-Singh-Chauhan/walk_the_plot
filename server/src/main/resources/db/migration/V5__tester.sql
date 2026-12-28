-- People who asked to join the closed test on Google Play. The email is the only thing kept: it goes
-- on the tester list in Play Console, and the row is deleted after 90 days.

CREATE TABLE tester (
  email       text PRIMARY KEY CHECK (email = lower(email) AND length(email) BETWEEN 6 AND 254),
  created_at  timestamptz NOT NULL
);
CREATE INDEX tester_created_at ON tester (created_at);
