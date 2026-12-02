CREATE TABLE IF NOT EXISTS experiments (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 start_slot INTEGER NOT NULL UNIQUE,
 end_slot INTEGER,
 capital REAL NOT NULL,
 notional REAL NOT NULL,
 cost REAL NOT NULL,
 version INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_experiment ON experiments((1)) WHERE end_slot IS NULL;
