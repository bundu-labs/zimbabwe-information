// Data sources for the comparison charts. Every source is open and keyless.
//   World Bank Open Data API     https://data.worldbank.org
//   IMF DataMapper API (WEO)     https://www.imf.org/external/datamapper
//   ZIMSTAT releases             https://www.zimstat.co.zw (figures entered by hand in datasets.js;
//                                the page is checked live for newer releases)
// Each fetch is cached at Cloudflare's edge, so the sources see at most a few calls a day.

import { TOURISM_ARRIVALS } from "./datasets.js";

// A short reason for a failed fetch, safe to show: the message only, never a stack trace.
const reason = (err) =>
  err instanceof Error
    ? err.message.split("\n")[0]
    : typeof err === "string"
      ? err
      : "unexpected error";
const DATASETS = { TOURISM_ARRIVALS };

const CACHE_SECONDS = 6 * 60 * 60;
const UA = {
  "user-agent":
    "nyuchi-economy-dashboard/1.0 (+https://economy.travel-info.co.zw)",
  accept: "application/json",
};
// Ask for everything back to 1960: the page lets readers choose how far back to look.
const FIRST_YEAR = 1960;

const WB = (code) =>
  `https://api.worldbank.org/v2/country/ZWE/indicator/${code}?format=json&date=${FIRST_YEAR}:2030&per_page=100`;
const WB_MULTI = (codes, code) =>
  `https://api.worldbank.org/v2/country/${codes.join(";")}/indicator/${code}?format=json&date=${FIRST_YEAR}:2030&per_page=500`;
const IMF = (code) =>
  `https://www.imf.org/external/datamapper/api/v1/${code}/ZWE`;

export const SOURCES = {
  wb: {
    name: "World Bank",
    url: "https://data.worldbank.org/country/zimbabwe",
    note: "World Development Indicators, annual",
  },
  imf: {
    name: "IMF",
    url: "https://www.imf.org/external/datamapper/profile/ZWE",
    note: "World Economic Outlook; recent years are estimates and later years are forecasts",
  },
  zimstat: {
    name: "ZIMSTAT",
    url: "https://zimstat.co.zw/industrial/tourism/",
    note: "Zimbabwe's national statistics agency; tourism counts come from Zimbabwe Tourism Authority records",
  },
};

// One chart per indicator; each lists the series that measure it.
export const CHARTS = [
  {
    id: "inflation",
    title: "Inflation",
    unit: "consumer prices, annual average %",
    format: "pct",
    scale: "symlog",
    note: "Plotted on a log scale so the 2019 to 2024 surge and the calm years both stay readable.",
    series: [
      { source: "wb", kind: "wb", code: "FP.CPI.TOTL.ZG" },
      { source: "imf", kind: "imf", code: "PCPIPCH" },
    ],
  },
  {
    id: "gdp_growth",
    title: "GDP growth",
    unit: "real, annual %",
    format: "pct",
    note: "The World Bank series jumps in 2017 because of how it records that year, not a real overnight change.",
    series: [
      { source: "wb", kind: "wb", code: "NY.GDP.MKTP.KD.ZG" },
      { source: "imf", kind: "imf", code: "NGDP_RPCH" },
    ],
  },
  {
    id: "gdp_usd",
    title: "GDP",
    unit: "current US$ billions",
    format: "usd_bn",
    series: [
      { source: "wb", kind: "wb", code: "NY.GDP.MKTP.CD", scale: 1e-9 },
      { source: "imf", kind: "imf", code: "NGDPD" },
    ],
  },
  {
    id: "current_account",
    title: "Current account balance",
    unit: "% of GDP",
    format: "pct",
    series: [
      { source: "wb", kind: "wb", code: "BN.CAB.XOKA.GD.ZS" },
      { source: "imf", kind: "imf", code: "BCA_NGDPD" },
    ],
  },
  {
    id: "debt",
    title: "Government debt",
    unit: "gross, % of GDP",
    format: "pct",
    series: [
      { source: "imf", kind: "imf", code: "GGXWDG_NGDP" },
      { source: "wb", kind: "wb", code: "GC.DOD.TOTL.GD.ZS" },
    ],
  },
  {
    id: "exports",
    title: "Exports",
    unit: "goods & services, % of GDP",
    format: "pct",
    series: [{ source: "wb", kind: "wb", code: "NE.EXP.GNFS.ZS" }],
  },
  // Tourism and money coming in from abroad.
  {
    id: "tourists",
    group: "flows",
    title: "Tourist arrivals",
    unit: "international visitors a year, millions",
    format: "count_m",
    note: "The World Bank series stops in 2020. ZIMSTAT's counts, from Zimbabwe Tourism Authority records, start in 2023. Neither publishes 2021 or 2022 openly.",
    series: [
      { source: "wb", kind: "wb", code: "ST.INT.ARVL", scale: 1e-6 },
      {
        source: "zimstat",
        kind: "static",
        dataset: "TOURISM_ARRIVALS",
        scale: 1e-6,
      },
    ],
  },
  {
    id: "remittances",
    group: "flows",
    title: "Money sent home",
    unit: "personal remittances received, current US$ billions",
    format: "usd_bn",
    note: "Money that Zimbabweans working abroad send back to families. It is larger than tourism and foreign investment combined.",
    series: [
      { source: "wb", kind: "wb", code: "BX.TRF.PWKR.CD.DT", scale: 1e-9 },
    ],
  },
  {
    id: "fx_official",
    group: "fxhist",
    title: "Official exchange rate",
    unit: "local currency per US$, yearly average",
    format: "rate",
    scale: "log",
    note: "Log scale: each gridline is ten times the one below. The unit changes over time: the Zimbabwe dollar to 2008, no local currency from 2009 to 2018 while the US dollar was used, the new Zimbabwe dollar from 2019 to 2024, and the ZiG (ZWG) from 2025.",
    series: [{ source: "wb", kind: "wb", code: "PA.NUS.FCRF" }],
  },
  {
    id: "fdi",
    group: "flows",
    title: "Foreign direct investment",
    unit: "net inflows, current US$ millions",
    format: "usd_m",
    series: [
      { source: "wb", kind: "wb", code: "BX.KLT.DINV.CD.WD", scale: 1e-6 },
    ],
  },
];

// Zimbabwe beside its neighbours, from one World Bank call per measure.
export const REGION_COUNTRIES = [
  { iso: "ZWE", name: "Zimbabwe" },
  { iso: "ZAF", name: "South Africa" },
  { iso: "ZMB", name: "Zambia" },
  { iso: "BWA", name: "Botswana" },
  { iso: "MOZ", name: "Mozambique" },
];
export const REGION_MEASURES = [
  {
    id: "gdp_growth",
    title: "GDP growth",
    unit: "real, annual %",
    format: "pct",
    code: "NY.GDP.MKTP.KD.ZG",
  },
  {
    id: "inflation",
    title: "Inflation",
    unit: "consumer prices, annual %",
    format: "pct",
    scale: "symlog",
    code: "FP.CPI.TOTL.ZG",
  },
  {
    id: "gdp_pc",
    title: "GDP per person",
    unit: "current US$",
    format: "usd",
    code: "NY.GDP.PCAP.CD",
  },
  {
    id: "fdi_gdp",
    title: "Foreign direct investment",
    unit: "net inflows, % of GDP",
    format: "pct",
    code: "BX.KLT.DINV.WD.GD.ZS",
  },
  {
    id: "remit_gdp",
    title: "Money sent home",
    unit: "remittances received, % of GDP",
    format: "pct",
    code: "BX.TRF.PWKR.DT.GD.ZS",
  },
];

async function getJson(url) {
  const r = await fetch(url, {
    headers: UA,
    cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function loadWb(code, scale = 1) {
  const data = await getJson(WB(code));
  const rows = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
  return rows
    .filter((d) => d.value !== null)
    .map((d) => ({ year: Number(d.date), value: d.value * scale }))
    .sort((a, b) => a.year - b.year);
}

// The DataMapper endpoint answers with every country; we keep Zimbabwe's row.
const imfCache = new Map();
function loadImf(code) {
  if (!imfCache.has(code)) {
    imfCache.set(
      code,
      getJson(IMF(code)).then((d) => {
        const row = d && d.values && d.values[code] && d.values[code].ZWE;
        if (!row) throw new Error("No Zimbabwe figures in the IMF answer");
        return Object.entries(row)
          .map(([y, v]) => ({ year: Number(y), value: v }))
          .filter(
            (p) => p.year >= FIRST_YEAR && p.year <= 2030 && p.value !== null,
          )
          .sort((a, b) => a.year - b.year);
      }),
    );
  }
  return imfCache.get(code);
}

async function loadSeries(s) {
  try {
    let points;
    if (s.kind === "wb") points = await loadWb(s.code, s.scale);
    else if (s.kind === "imf") points = await loadImf(s.code);
    else if (s.kind === "static")
      points = (DATASETS[s.dataset] || []).map((p) => ({
        year: p.year,
        value: p.value * (s.scale || 1),
      }));
    else points = [];
    return {
      source: s.source,
      name: SOURCES[s.source].name,
      ok: true,
      points,
      // IMF figures for the current year onward are projections.
      forecastFrom: s.kind === "imf" ? new Date().getUTCFullYear() : null,
      code: s.code || s.dataset,
    };
  } catch (err) {
    return {
      source: s.source,
      name: SOURCES[s.source].name,
      ok: false,
      error: reason(err),
      points: [],
      code: s.code || s.dataset,
    };
  }
}

export async function loadCharts() {
  imfCache.clear();
  return Promise.all(
    CHARTS.map(async (c) => ({
      id: c.id,
      group: c.group || "compare",
      title: c.title,
      unit: c.unit,
      format: c.format,
      scale: c.scale || "linear",
      note: c.note || null,
      series: (await Promise.all(c.series.map(loadSeries))).filter(
        (s) => !s.ok || s.points.length > 0,
      ),
    })),
  );
}

export async function loadRegion() {
  const isos = REGION_COUNTRIES.map((c) => c.iso);
  return Promise.all(
    REGION_MEASURES.map(async (m) => {
      try {
        const data = await getJson(WB_MULTI(isos, m.code));
        const rows =
          Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
        const countries = REGION_COUNTRIES.map((c) => ({
          iso: c.iso,
          name: c.name,
          points: rows
            .filter((r) => r.countryiso3code === c.iso && r.value !== null)
            .map((r) => ({ year: Number(r.date), value: r.value }))
            .sort((a, b) => a.year - b.year),
        }));
        return {
          id: m.id,
          title: m.title,
          unit: m.unit,
          format: m.format,
          scale: m.scale || "linear",
          code: m.code,
          ok: true,
          countries,
        };
      } catch (err) {
        return {
          id: m.id,
          title: m.title,
          unit: m.unit,
          format: m.format,
          scale: m.scale || "linear",
          code: m.code,
          ok: false,
          error: reason(err),
          countries: [],
        };
      }
    }),
  );
}

// ZIMSTAT has no API, so its figures are entered by hand. To keep them honest, read ZIMSTAT's own
// listing pages and report the newest release they link to. The page then says when a newer
// release is out than the one shown. Reading numbers out of the PDFs and old-format .xls files
// isn't reliable enough to publish, so only the release itself is detected.
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
async function getText(url) {
  const r = await fetch(url, {
    headers: { ...UA, accept: "text/html" },
    cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
export async function checkZimstat(shown) {
  const out = { checkedAt: new Date().toISOString() };
  const [cpi, tour] = await Promise.allSettled([
    getText("https://zimstat.co.zw/consumer-price-index/"),
    getText("https://zimstat.co.zw/industrial/tourism/"),
  ]);
  if (cpi.status === "fulfilled") {
    let best = null;
    for (const m of cpi.value.matchAll(
      /https?:\/\/[^"'\s>]*CPI_ZWG_(\d{2})_(\d{4})\.pdf/g,
    )) {
      const key = Number(m[2]) * 100 + Number(m[1]);
      if (!best || key > best.key)
        best = { key, url: m[0], month: `${MONTHS[Number(m[1]) - 1]} ${m[2]}` };
    }
    out.cpi = best
      ? {
          ok: true,
          latest: best.month,
          url: best.url,
          newer: best.key > shown.cpiKey,
        }
      : { ok: false, error: "No release link found" };
  } else
    out.cpi = {
      ok: false,
      error: reason(cpi.reason),
    };
  if (tour.status === "fulfilled") {
    let best = null;
    for (const m of tour.value.matchAll(
      /https?:\/\/[^"'\s>]*\/tourism\/(\d{4})\/Q([1-4])\/[^"'\s>]*\.pdf/g,
    )) {
      const key = Number(m[1]) * 10 + Number(m[2]);
      if (!best || key > best.key)
        best = { key, url: m[0], quarter: `Q${m[2]} ${m[1]}` };
    }
    out.tourism = best
      ? {
          ok: true,
          latest: best.quarter,
          url: best.url,
          newer: best.key > shown.tourismKey,
        }
      : { ok: false, error: "No release link found" };
  } else
    out.tourism = {
      ok: false,
      error: reason(tour.reason),
    };
  return out;
}

export async function loadFx() {
  try {
    const d = await getJson("https://open.er-api.com/v6/latest/USD");
    if (d.result !== "success") throw new Error("Rate source returned no data");
    return {
      ok: true,
      updated: new Date(d.time_last_update_unix * 1000).toISOString(),
      zwg: d.rates.ZWG ?? null,
      zar: d.rates.ZAR ?? null,
      cny: d.rates.CNY ?? null,
    };
  } catch (err) {
    return { ok: false, error: reason(err) };
  }
}
