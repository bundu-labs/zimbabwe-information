// Zimbabwe's trade with each partner country, from the IMF's International Trade in Goods by
// partner (IMTS, the dataset that replaced the Direction of Trade Statistics). Key-free SDMX.
// UN Comtrade and WITS hold the same figures by product, but their terms allow internal use only,
// so they are not used here.

export const IMTS_START = 2010;
const IMTS_BASE = "https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IMTS";
const FLOWS = { export: "XG_FOB_USD", import: "MG_CIF_USD" };

// Names for the partners that show up in Zimbabwe's figures; anything else keeps its ISO code.
export const PARTNER_NAMES = {
  ZAF: "South Africa",
  ARE: "United Arab Emirates",
  CHN: "China",
  MOZ: "Mozambique",
  ZMB: "Zambia",
  BWA: "Botswana",
  NAM: "Namibia",
  MWI: "Malawi",
  TZA: "Tanzania",
  COD: "DR Congo",
  AGO: "Angola",
  KEN: "Kenya",
  MUS: "Mauritius",
  NGA: "Nigeria",
  GBR: "United Kingdom",
  USA: "United States",
  BEL: "Belgium",
  NLD: "Netherlands",
  DEU: "Germany",
  FRA: "France",
  ITA: "Italy",
  ESP: "Spain",
  CHE: "Switzerland",
  IND: "India",
  IDN: "Indonesia",
  JPN: "Japan",
  KOR: "South Korea",
  SGP: "Singapore",
  HKG: "Hong Kong",
  MYS: "Malaysia",
  THA: "Thailand",
  VNM: "Vietnam",
  PAK: "Pakistan",
  BHR: "Bahrain",
  SAU: "Saudi Arabia",
  KWT: "Kuwait",
  OMN: "Oman",
  QAT: "Qatar",
  ISR: "Israel",
  TUR: "Türkiye",
  RUS: "Russia",
  BRA: "Brazil",
  ARG: "Argentina",
  CAN: "Canada",
  AUS: "Australia",
  NZL: "New Zealand",
  BHS: "Bahamas",
  EGY: "Egypt",
  ETH: "Ethiopia",
  SWZ: "Eswatini",
  LSO: "Lesotho",
  RWA: "Rwanda",
  UGA: "Uganda",
};

// Parse an SDMX 2.1 StructureSpecificData message: one Series per partner, one Obs per year.
// Group codes (G001 World, G200 Africa and so on) and residual codes are skipped.
export function parseImts(xml) {
  const out = [];
  const series = /<Series ([^>]*?)(?:\/>|>([\s\S]*?)<\/Series>)/g;
  let m;
  while ((m = series.exec(xml))) {
    const attrs = m[1];
    const cp = /COUNTERPART_COUNTRY="([^"]+)"/.exec(attrs);
    if (!cp || !/^[A-Z]{3}$/.test(cp[1])) continue;
    const obs = /<Obs ([^>]*?)\/>/g;
    let o;
    while ((o = obs.exec(m[2] || ""))) {
      const t = /TIME_PERIOD="(\d{4})"/.exec(o[1]);
      const v = /OBS_VALUE="([-\d.eE]+)"/.exec(o[1]);
      const d = /DERIVATION_TYPE="([^"]+)"/.exec(o[1]);
      if (t && v)
        out.push({
          partner: cp[1],
          year: Number(t[1]),
          value: Number(v[1]),
          derivation: d ? d[1] : null,
        });
    }
  }
  return out;
}

export async function imtsRows(flow, now, fetchText) {
  const key = `ZWE.${FLOWS[flow]}..A`;
  const url = `${IMTS_BASE}/${key}?startPeriod=${IMTS_START}`;
  const xml = await fetchText(url);
  if (!xml.includes("StructureSpecificData"))
    throw new Error("IMF trade data came back in an unexpected form");
  return parseImts(xml).map((r) => [
    r.year,
    r.partner,
    PARTNER_NAMES[r.partner] || r.partner,
    flow,
    r.value,
    r.derivation,
    "imf-imts",
    `IMTS:ZWE.${FLOWS[flow]}.${r.partner}.A`,
    url,
    now,
  ]);
}

// The same rows from a copy of the IMF's answer kept in this repository (trade-snapshot.json), for
// when the Worker can't reach the IMF: api.imf.org has failed the TLS handshake with Cloudflare
// (HTTP 525) on every try since launch. retrieved_at is when the copy was read, so the age shows.
export function imtsSnapshotRows(flow, snapshot) {
  const url = `${IMTS_BASE}/ZWE.${FLOWS[flow]}..A?startPeriod=${IMTS_START}`;
  return (snapshot.flows[flow] || []).map(
    ([year, partner, value, derivation]) => [
      year,
      partner,
      PARTNER_NAMES[partner] || partner,
      flow,
      value,
      derivation,
      "imf-imts",
      `IMTS:ZWE.${FLOWS[flow]}.${partner}.A`,
      url,
      snapshot.retrieved_at,
    ],
  );
}

export const TRADE_SQL =
  "INSERT INTO trade_partners (year, partner, partner_name, flow, value_usd, derivation, source, source_code, source_url, retrieved_at)";
export const TRADE_UPSERT =
  "ON CONFLICT (year, partner, flow, source) DO UPDATE SET partner_name = excluded.partner_name, value_usd = excluded.value_usd, derivation = excluded.derivation, source_code = excluded.source_code, source_url = excluded.source_url, retrieved_at = excluded.retrieved_at";

// The table is created here too, so a deploy that hasn't had its migration applied still loads.
export const TRADE_DDL = [
  "CREATE TABLE IF NOT EXISTS trade_partners (year INTEGER NOT NULL, partner TEXT NOT NULL, partner_name TEXT NOT NULL, flow TEXT NOT NULL CHECK (flow IN ('export', 'import')), value_usd REAL NOT NULL, derivation TEXT, source TEXT NOT NULL, source_code TEXT, source_url TEXT, retrieved_at TEXT NOT NULL, PRIMARY KEY (year, partner, flow, source))",
  "CREATE INDEX IF NOT EXISTS trade_by_partner ON trade_partners (partner, flow, year)",
];

/* ── Handlers ── */

// The top partners for a year, by exports plus imports. Defaults to the latest year that has
// both flows for most partners.
export async function tradePartners(env, p) {
  const latest = await env.DB.prepare(
    "SELECT MAX(year) AS y FROM trade_partners WHERE source = 'imf-imts' AND flow = 'import'",
  ).first();
  const year = p.year || (latest && latest.y);
  if (!year) return { status: 503, error: "Trade figures haven't loaded yet" };
  const { results } = await env.DB.prepare(
    `SELECT partner, partner_name,
       SUM(CASE WHEN flow = 'export' THEN value_usd ELSE 0 END) AS exports_usd,
       SUM(CASE WHEN flow = 'import' THEN value_usd ELSE 0 END) AS imports_usd,
       MAX(retrieved_at) AS retrieved_at
     FROM trade_partners WHERE source = 'imf-imts' AND year = ? GROUP BY partner, partner_name`,
  )
    .bind(year)
    .all();
  const data = results
    .map((r) => ({
      ...r,
      total_usd: r.exports_usd + r.imports_usd,
      balance_usd: r.exports_usd - r.imports_usd,
    }))
    .sort((a, b) => b.total_usd - a.total_usd)
    .slice(0, p.limit || 10)
    .map((r, i) => ({
      rank: i + 1,
      ...r,
      source: "imf-imts",
      source_url: "https://data.imf.org/en/datasets/IMF.STA:IMTS",
    }));
  return { year, data };
}

// Exports, imports and the balance with one or more partners, year by year.
export async function tradeSeries(env, p) {
  const partners = p.partner.split(",").slice(0, 12);
  const where = [
    "source = 'imf-imts'",
    `partner IN (${partners.map(() => "?").join(",")})`,
  ];
  const args = [...partners];
  if (p.from) {
    where.push("year >= ?");
    args.push(p.from);
  }
  if (p.to) {
    where.push("year <= ?");
    args.push(p.to);
  }
  const { results } = await env.DB.prepare(
    `SELECT year, partner, partner_name, flow, value_usd, derivation, source, source_code, source_url, retrieved_at FROM trade_partners WHERE ${where.join(" AND ")} ORDER BY partner, year, flow`,
  )
    .bind(...args)
    .all();
  return results;
}
