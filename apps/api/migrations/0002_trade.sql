-- Zimbabwe's goods trade with each partner country, one row per year, partner and flow.
-- Source 'imf-imts': the IMF's International Trade in Goods by partner (formerly DOTS). Values are
-- US dollars: exports free on board, imports including cost, insurance and freight. Many of
-- Zimbabwe's figures are mirror data (derived from what the partner reported); derivation says so.
CREATE TABLE IF NOT EXISTS trade_partners (
  year INTEGER NOT NULL,
  partner TEXT NOT NULL,
  partner_name TEXT NOT NULL,
  flow TEXT NOT NULL CHECK (flow IN ('export', 'import')),
  value_usd REAL NOT NULL,
  derivation TEXT,
  source TEXT NOT NULL,
  source_code TEXT,
  source_url TEXT,
  retrieved_at TEXT NOT NULL,
  PRIMARY KEY (year, partner, flow, source)
);
CREATE INDEX IF NOT EXISTS trade_by_partner ON trade_partners (partner, flow, year);
