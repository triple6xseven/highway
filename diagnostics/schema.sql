-- One bounded, private queue. Insertion and eviction run in the same D1 batch.
CREATE TABLE IF NOT EXISTS rides (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt TEXT NOT NULL UNIQUE,
  received INTEGER NOT NULL DEFAULT (unixepoch()),
  version INTEGER NOT NULL,
  build TEXT NOT NULL,
  summary TEXT NOT NULL CHECK (json_valid(summary)),
  windows TEXT NOT NULL CHECK (json_valid(windows) AND json_array_length(windows) BETWEEN 1 AND 3600),
  spikes TEXT NOT NULL CHECK (json_valid(spikes) AND json_array_length(spikes) <= 256)
);
