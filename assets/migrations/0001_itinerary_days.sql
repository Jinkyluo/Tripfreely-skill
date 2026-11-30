CREATE TABLE IF NOT EXISTS itinerary_days (
  day_key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision >= 1),
  base_hash TEXT NOT NULL,
  items_json TEXT NOT NULL CHECK (json_valid(items_json) AND json_type(items_json) = 'array')
);
