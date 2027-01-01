-- Additive; the web/PWA/Capacitor rides table and its retention are untouched.
CREATE TABLE IF NOT EXISTS native_rides(
  seq INTEGER PRIMARY KEY AUTOINCREMENT, receipt TEXT NOT NULL UNIQUE,
  received INTEGER NOT NULL DEFAULT (unixepoch()), kind TEXT NOT NULL CHECK(kind IN ('city','tidal')),
  build TEXT NOT NULL, payload TEXT NOT NULL CHECK(json_valid(payload) AND length(CAST(payload AS BLOB)) BETWEEN 1 AND 65536)
);
