CREATE TABLE IF NOT EXISTS expense_days (
  day_key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  rows_json TEXT NOT NULL CHECK (json_valid(rows_json) AND json_type(rows_json) = 'array')
);
