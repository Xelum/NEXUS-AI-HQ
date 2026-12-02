CREATE TABLE IF NOT EXISTS observations (
 slot INTEGER PRIMARY KEY,
 captured_at INTEGER NOT NULL,
 status TEXT NOT NULL,
 error TEXT,
 action TEXT,
 price REAL,
 verified INTEGER NOT NULL DEFAULT 0,
 quote_time TEXT,
 quality REAL,
 regime TEXT,
 score REAL,
 threshold REAL,
 features TEXT,
 open_notional REAL NOT NULL DEFAULT 0,
 trade_state TEXT NOT NULL DEFAULT 'none',
 pnl REAL,
 trade_verified INTEGER NOT NULL DEFAULT 0,
 exit_price REAL,
 exit_slot INTEGER
);
CREATE INDEX IF NOT EXISTS obs_trade ON observations(trade_state,slot);
