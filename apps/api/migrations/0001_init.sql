-- Zimbabwe data API: schema for D1 (SQLite).
-- Every stored value keeps its source, the source's own code for the series,
-- the page it came from, its licence and when it was retrieved, so any number
-- served or exported can be traced back.

-- allow_training is the switch Nyuchi's own training jobs read (1 = may be used, 0 = skip).
-- It's set once from the catalog when a source is first added; after that only SQL changes it,
-- so a flip in the database is never undone by a deploy. public = 0 keeps a source's rows off
-- the public /v1 endpoints (the private side still has them).
CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  publisher TEXT NOT NULL,
  url TEXT NOT NULL,
  licence TEXT NOT NULL,
  licence_url TEXT,
  attribution TEXT,
  public INTEGER NOT NULL DEFAULT 1 CHECK (public IN (0, 1)),
  allow_training INTEGER NOT NULL DEFAULT 0 CHECK (allow_training IN (0, 1)),
  last_reviewed TEXT,
  training_note TEXT,
  note TEXT
);

-- Per-series exceptions to a source's allow_training. series is an indicator id from
-- /v1/indicators, 'fx_rates' for a source's exchange rates, or 'weather_daily'.
CREATE TABLE IF NOT EXISTS training_overrides (
  series TEXT NOT NULL,
  source TEXT NOT NULL,
  allow_training INTEGER NOT NULL CHECK (allow_training IN (0, 1)),
  note TEXT,
  set_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (series, source)
);

CREATE TABLE IF NOT EXISTS indicators (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  unit TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'annual',
  description TEXT
);

-- One row per value: an indicator from one source for one country and period.
-- period is 'YYYY' for annual, 'YYYY-MM' for monthly, 'YYYY-Qn' for quarterly.
CREATE TABLE IF NOT EXISTS observations (
  indicator TEXT NOT NULL,
  source TEXT NOT NULL,
  country TEXT NOT NULL,
  period TEXT NOT NULL,
  year INTEGER NOT NULL,
  value REAL NOT NULL,
  forecast INTEGER NOT NULL DEFAULT 0,
  source_code TEXT,
  source_url TEXT,
  retrieved_at TEXT NOT NULL,
  PRIMARY KEY (indicator, source, country, period)
);
CREATE INDEX IF NOT EXISTS obs_by_country ON observations (country, indicator, year);

-- Daily official rates, per US dollar. The Reserve Bank of Zimbabwe's rates (source 'rbz') go back
-- to the ZiG's launch in April 2024 and are public; the ExchangeRate-API snapshots ('er-api') are
-- private, because its terms don't allow re-serving them.
CREATE TABLE IF NOT EXISTS fx_rates (
  date TEXT NOT NULL,
  currency TEXT NOT NULL,
  per_usd REAL NOT NULL,
  bid REAL,
  ask REAL,
  source TEXT NOT NULL,
  source_url TEXT,
  source_updated_at TEXT,
  retrieved_at TEXT NOT NULL,
  PRIMARY KEY (date, currency, source)
);
CREATE INDEX IF NOT EXISTS fx_by_currency ON fx_rates (currency, source, date);

-- Days the Reserve Bank published no rates file (weekends, holidays), so the backfill skips them.
CREATE TABLE IF NOT EXISTS rbz_missing (
  date TEXT PRIMARY KEY,
  checked_at TEXT NOT NULL
);

-- The day's forecast for each provincial capital from mukoko weather, kept once a day.
CREATE TABLE IF NOT EXISTS weather_daily (
  date TEXT NOT NULL,
  city TEXT NOT NULL,
  province TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  temp_max REAL,
  temp_min REAL,
  rain_chance REAL,
  weather_code INTEGER,
  provider TEXT,
  source TEXT NOT NULL DEFAULT 'mukoko-weather',
  retrieved_at TEXT NOT NULL,
  PRIMARY KEY (date, city)
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  year INTEGER NOT NULL,
  date TEXT NOT NULL,
  short TEXT NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  source TEXT NOT NULL,
  url TEXT NOT NULL
);

-- What the publishers say is their newest release, read from their own pages.
CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  publisher TEXT NOT NULL,
  title TEXT NOT NULL,
  shown TEXT NOT NULL,
  latest TEXT,
  url TEXT,
  newer INTEGER NOT NULL DEFAULT 0,
  ok INTEGER NOT NULL DEFAULT 0,
  checked_at TEXT NOT NULL
);

-- A record of every scheduled load, for the /v1/status endpoint.
CREATE TABLE IF NOT EXISTS loads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  ok INTEGER,
  rows INTEGER,
  detail TEXT
);

-- Daily call counts per endpoint and referring site. No IP addresses, no
-- query strings and no user agents are kept.
CREATE TABLE IF NOT EXISTS usage_daily (
  day TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  referrer TEXT NOT NULL,
  status INTEGER NOT NULL,
  cache TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, endpoint, referrer, status, cache)
);
