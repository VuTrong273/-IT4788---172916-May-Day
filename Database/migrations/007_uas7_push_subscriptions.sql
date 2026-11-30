CREATE TABLE IF NOT EXISTS uas7_push_subscriptions (
  expo_token text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  timezone_offset_minutes integer NOT NULL CHECK (timezone_offset_minutes BETWEEN -840 AND 840),
  sent_on date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_uas7_push_user ON uas7_push_subscriptions(user_id);
