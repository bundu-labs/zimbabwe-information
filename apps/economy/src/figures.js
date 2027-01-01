// The figures the Worker writes into each page before it answers, so a reader, search engine or AI
// tool that runs no JavaScript still gets them. They come from the data API's database through the
// service binding, one small set per page (loadFigures), and are turned into a sentence that answers
// the page's question, a table with the date and source of every figure, and the page's Dataset
// descriptions. The charts still load in the browser from /api/data.
//
// Two rules hold everywhere here: every figure is written with the date it covers, and a forecast
// is never shown as a figure that has happened.
import {
  CHINA_FINANCE,
  EVENTS,
  PROVINCES,
  PROVINCE_SOURCES,
  TOURISM_LATEST,
  ZIMSTAT_CPI,
} from "./datasets.js";

export const ORIGIN = "https://economy.travel-info.co.zw";

// The address the travel site publishes on its contact page.
export const CONTACT = "hi@travel-info.co.zw";

export const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/* ── Publishers and what their terms allow ─────────────────── */
// Read at each publisher's own page on 1 January 2027 (the World Bank's on 26 December 2026). open:
// its figures are also offered as CSV files here. api: its figures are in the free data API, with
// the conditions it sets (apps/api/src/open.js). The rest are shown here with credit and a link.
const CC_BY = "https://creativecommons.org/licenses/by/4.0/";
export const PUBLISHERS = {
  wb: {
    name: "World Bank",
    url: "https://data.worldbank.org/country/zimbabwe",
    open: true,
    licence: "Creative Commons Attribution 4.0",
    licenceUrl: CC_BY,
    terms: "Free to reuse, commercial use included, with credit",
  },
  usgs: {
    name: "US Geological Survey",
    url: "https://www.usgs.gov/centers/national-minerals-information-center/africa-and-middle-east",
    open: true,
    licence: "US public domain",
    licenceUrl:
      "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits",
    terms: "Free to reuse; the Survey asks for credit",
  },
  imf: {
    name: "International Monetary Fund",
    url: "https://www.imf.org/external/datamapper/profile/ZWE",
    api: true,
    licence: "IMF copyright and usage terms",
    licenceUrl: "https://www.imf.org/en/About/copyright-and-terms",
    terms:
      "Reuse with credit and a link; ask the IMF first for commercial use or training AI models",
  },
  "imf-imts": {
    name: "International Monetary Fund, trade by partner country",
    url: "https://data.imf.org/en/datasets/IMF.STA:IMTS",
    api: true,
    licence: "IMF copyright and usage terms",
    licenceUrl: "https://www.imf.org/en/About/copyright-and-terms",
    terms:
      "Reuse with credit and a link; ask the IMF first for commercial use or training AI models",
  },
  rbz: {
    name: "Reserve Bank of Zimbabwe",
    url: "https://www.rbz.co.zw/index.php/research/markets/exchange-rates",
    api: true,
    licence: "No licence published",
    terms:
      "Reuse the figures with credit; ask the Reserve Bank before copying its documents",
  },
  "rbz-stats": {
    name: "Reserve Bank of Zimbabwe",
    url: "https://www.rbz.co.zw/index.php/research/markets/interest-rates",
    api: true,
    licence: "No licence published",
    terms:
      "Reuse the figures with credit; ask the Reserve Bank before copying its documents",
  },
  zimstat: {
    name: "ZIMSTAT",
    url: "https://www.zimstat.co.zw",
    api: true,
    licence: "ZIMSTAT copyright",
    licenceUrl:
      "https://zimstat.co.zw/copyright-disclaimer-and-privacy-policy/",
    terms:
      "Reuse the figures with credit; ask ZIMSTAT before copying its documents",
  },
  "zimstat-pdl": {
    name: "ZIMSTAT",
    url: "https://www.zimstat.co.zw/poverty-datum-line/",
    api: true,
    licence: "ZIMSTAT copyright",
    licenceUrl:
      "https://zimstat.co.zw/copyright-disclaimer-and-privacy-policy/",
    terms:
      "Reuse the figures with credit; ask ZIMSTAT before copying its documents",
  },
  zera: {
    name: "Zimbabwe Energy Regulatory Authority (ZERA)",
    url: "https://www.zera.co.zw/",
    licence: "ZERA's terms of use",
    licenceUrl: "https://www.zera.co.zw/terms-of-use/",
    terms: "Ask ZERA before copying its material or passing it on",
  },
  zra: {
    name: "Zambezi River Authority",
    url: "https://www.zambezira.org/hydrology/lake-levels",
    api: true,
    licence: "All rights reserved",
    terms:
      "Reuse the figures with credit; ask the Authority before copying its documents",
  },
  timb: {
    name: "Tobacco Industry and Marketing Board (TIMB)",
    url: "https://www.timb.co.zw/",
    api: true,
    licence: "All rights reserved",
    terms:
      "Reuse the figures with credit; ask TIMB before copying its documents",
  },
  aiddata: {
    name: "AidData, William & Mary",
    url: "https://www.aiddata.org/data/aiddatas-global-chinese-development-finance-dataset-version-3-0",
    api: true,
    licence: "Open Data Commons Attribution",
    licenceUrl: "https://opendatacommons.org/licenses/by/1-0/",
    terms: "Free to reuse with AidData's citation",
  },
  weather: {
    name: "Mukoko Weather, forecasts via Open-Meteo",
    url: "https://weather.mukoko.com",
    licence: "Creative Commons Attribution 4.0",
    licenceUrl: "https://open-meteo.com/en/licence",
    terms: "Free to reuse with credit to Open-Meteo",
  },
};

/* ── What each page needs ──────────────────────────────────── */
const NEIGHBOURS = {
  ZWE: "Zimbabwe",
  ZAF: "South Africa",
  ZMB: "Zambia",
  BWA: "Botswana",
  MOZ: "Mozambique",
};
const REGION = [
  "gdp_growth",
  "inflation",
  "gdp_per_person",
  "fdi_gdp",
  "remittances_gdp",
];
const NEEDS = {
  "": {
    inds: ["gdp_growth", "gdp_usd"],
    topics: ["energy", "cost_of_living"],
    rates: true,
    trade: true,
  },
  growth: {
    inds: [
      "gdp_growth",
      "gdp_usd",
      "inflation",
      "government_debt",
      "current_account",
      "exports",
    ],
  },
  neighbours: { inds: REGION, region: true },
  "cost-of-living": { topics: ["cost_of_living"] },
  tourism: { topics: ["tourism"], inds: ["tourist_arrivals"] },
  "exchange-rates": { rates: true, zig: true, inds: ["fx_official"] },
  "interest-rates": { topics: ["money"] },
  trade: { trade: true },
  mining: { topics: ["mining"] },
  "money-flows": { inds: ["remittances", "fdi", "tourist_arrivals"] },
  farming: { topics: ["farming"] },
  budget: { topics: ["government"] },
  "fuel-and-power": { topics: ["energy"] },
  weather: { weather: true },
};

// Reads a page's figures. A part that fails is left out and marks the answer incomplete, so it is
// asked for again soon; nothing here throws.
export async function loadFigures(env, slug, loadWeather) {
  const need = NEEDS[slug];
  const out = {
    readAt: new Date().toISOString(),
    complete: true,
    inds: {},
    topics: {},
  };
  if (!need) return out;
  const get = async (path, use) => {
    try {
      const r = await env.DATA.fetch("https://api.travel-info.co.zw" + path);
      if (!r.ok) throw new Error(`Data API answered ${r.status}`);
      use(await r.json());
    } catch {
      out.complete = false;
    }
  };
  const country = need.region ? Object.keys(NEIGHBOURS).join(",") : "ZWE";
  await Promise.all([
    ...(need.inds || []).map((id) =>
      get(`/v1/indicators/${id}?country=${country}`, (d) => {
        out.inds[id] = { ...d.indicator, points: d.data };
      }),
    ),
    ...(need.topics || []).map((t) =>
      get(`/v1/topics/${t}`, (d) => {
        out.topics[t] = d.data;
      }),
    ),
    need.trade &&
      get("/v1/trade/partners?limit=10", (d) => {
        out.trade = { year: d.year, top: d.data };
      }),
    need.rates &&
      get("/v1/rates/latest", (d) => {
        out.rates = d.data.filter((r) => r.source === "rbz");
      }),
    need.zig &&
      get("/v1/rates?currency=ZWG&source=rbz", (d) => {
        out.zig = d.data;
      }),
    need.weather &&
      loadWeather(env).then(
        (w) => {
          out.cities = w.cities;
        },
        () => {
          out.complete = false;
        },
      ),
  ]);
  return out;
}

/* ── Numbers and dates in words ────────────────────────────── */
const num = (v, d = 1) =>
  v.toLocaleString("en", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
// Two decimals at most, so "66 million" and "48.76 billion".
const short = (v) => v.toLocaleString("en", { maximumFractionDigits: 2 });
const big = (v) =>
  Math.abs(v) >= 1e9
    ? short(v / 1e9) + " billion"
    : Math.abs(v) >= 1e6
      ? short(v / 1e6) + " million"
      : num(v, 0);
// The catalogue's fmt names, as in site/scripts/page.js, with the unit spelled out.
export const WORDS = {
  pct: (v) => num(v) + "%",
  kg: (v) => num(v / 1000) + " tonnes",
  t: (v) => big(v) + " tonnes",
  kt: (v) => big(v * 1000) + " tonnes",
  carats: (v) => big(v) + " carats",
  m: (v) => num(v, 2) + " metres",
  usd: (v) => "US$" + num(v, 2),
  usd_whole: (v) => "US$" + num(v, 0),
  usd_bn: (v) => "US$" + big(v * 1e9),
  usd_m: (v) => "US$" + big(v * 1e6),
  zwg: (v) => "ZiG " + num(v, 2),
  zwgk: (v) => "ZiG " + big(v * 1000),
  count_m: (v) => big(v * 1e6),
  rate: (v) => num(v, 2),
  num: (v) => num(v, 2),
};
// How the indicators outside a topic are written; topics carry their own fmt.
const IND_FMT = {
  gdp_growth: "pct",
  inflation: "pct",
  gdp_usd: "usd_bn",
  gdp_per_person: "usd_whole",
  current_account: "pct",
  government_debt: "pct",
  exports: "pct",
  tourist_arrivals: "count_m",
  remittances: "usd_bn",
  remittances_gdp: "pct",
  fdi: "usd_m",
  fdi_gdp: "pct",
  fx_official: "rate",
};
const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
// "2026" stays, "2026-11" reads as "November 2026", "2026-09-22" as "22 September 2026".
export function dateText(p) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(p));
  if (!m) return String(p);
  const month = `${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  return m[3] ? `${Number(m[3])} ${month}` : month;
}
const inOn = (p) =>
  (/^\d{4}-\d{2}-\d{2}/.test(p) ? "on " : "in ") + dateText(p);
const list = (parts) =>
  parts.length < 2
    ? parts.join("")
    : parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1];

/* ── Picking the newest figure that has happened ───────────── */
// The IMF publishes figures for years to come; those are forecasts from the current year on.
const isForecast = (p) =>
  p.forecast === true ||
  p.forecast === 1 ||
  (p.source === "imf" && p.year >= new Date().getUTCFullYear());
export function newest(points, source, country = "ZWE") {
  const own = (points || []).filter(
    (p) =>
      (!source || p.source === source) &&
      (!p.country || p.country === country) &&
      p.value != null &&
      !isForecast(p),
  );
  if (!own.length) return null;
  const by = (a, b) => (a.period < b.period ? -1 : 1);
  own.sort(by);
  return { ...own[own.length - 1], first: own[0].period };
}
const forecastFor = (points, year) =>
  (points || []).find(
    (p) => p.source === "imf" && p.year === year && isForecast(p),
  ) || null;

// One row of a page's table.
function row(id, title, unit, fmt, p, extra) {
  return {
    id,
    title,
    unit,
    value: (WORDS[fmt] || WORDS.num)(p.value),
    raw: p.value,
    period: p.period,
    first: p.first,
    source: p.source,
    url: p.source_url,
    csv:
      PUBLISHERS[p.source]?.open && fileFor(id)
        ? `/data/${fileFor(id)}.csv`
        : null,
    readAt: p.retrieved_at,
    ...extra,
  };
}
// Rows for an indicator, one per source, plus the IMF's forecast for this year where asked for.
function indRows(f, id, { forecast = false } = {}) {
  const ind = f.inds[id];
  if (!ind) return [];
  const fmt = IND_FMT[id];
  const sources = [...new Set(ind.points.map((p) => p.source))];
  const rows = sources
    .map((s) => newest(ind.points, s))
    .filter(Boolean)
    .map((p) => row(id, ind.title, ind.unit, fmt, p));
  const fc = forecast && forecastFor(ind.points, new Date().getUTCFullYear());
  if (fc)
    rows.push(
      row(id, `${ind.title}, forecast`, ind.unit, fmt, fc, { forecast: true }),
    );
  return rows;
}
const topicSeries = (f, topic, id) =>
  (f.topics[topic] || []).find((s) => s.id === id);
function topicRows(f, topic, ids) {
  return (f.topics[topic] || [])
    .filter((s) => !ids || ids.includes(s.id))
    .flatMap((s) =>
      [...new Set(s.points.map((p) => p.source))]
        .map((src) => newest(s.points, src))
        .filter(Boolean)
        .map((p) => row(s.id, s.title, s.unit, s.fmt, p)),
    );
}
// The newest value of a topic's series, or null.
const at = (f, topic, id, source) => {
  const s = topicSeries(f, topic, id);
  const p = s && newest(s.points, source);
  return p ? { ...p, text: (WORDS[s.fmt] || WORDS.num)(p.value) } : null;
};
const ind = (f, id, source, country) => {
  const p = f.inds[id] && newest(f.inds[id].points, source, country);
  return p ? { ...p, text: WORDS[IND_FMT[id]](p.value) } : null;
};

function cpiRows() {
  const z = ZIMSTAT_CPI;
  const period = `${String(z.monthKey).slice(0, 4)}-${String(z.monthKey).slice(4)}`;
  const one = (key, title) =>
    row("cpi_" + key, title, "on a year earlier, monthly", "pct", {
      value: z[key].yoy,
      period,
      source: "zimstat",
      source_url: z[key].url,
      retrieved_at: z.released,
    });
  return [
    one("zwg", "Inflation, prices in ZiG"),
    one("usd", "Inflation, prices in US dollars"),
  ];
}
const cpiText = () => {
  const z = ZIMSTAT_CPI;
  return `Prices in ZiG were ${num(z.zwg.yoy)}% higher in ${z.month} than a year earlier, and prices in US dollars ${num(z.usd.yoy)}% higher, according to ZIMSTAT.`;
};

/* ── Exchange rates ────────────────────────────────────────── */
const CURRENCY = {
  ZWG: "Zimbabwe Gold (ZiG, ZWG)",
  ZAR: "South African rand (ZAR)",
  BWP: "Botswana pula (BWP)",
  ZMW: "Zambian kwacha (ZMW)",
  MZN: "Mozambican metical (MZN)",
  CNY: "Chinese yuan (CNY)",
  EUR: "Euro (EUR)",
  GBP: "British pound (GBP)",
};
const zigNow = (f) => (f.rates || []).find((r) => r.currency === "ZWG");
const rateText = (r) =>
  `The Reserve Bank of Zimbabwe's official rate was ZiG ${num(r.per_usd, 2)} per US dollar on ${dateText(r.date)}.`;
const rateRows = (f, only) =>
  Object.keys(CURRENCY)
    .filter((c) => !only || only.includes(c))
    .map((c) => (f.rates || []).find((r) => r.currency === c))
    .filter(Boolean)
    .map((r) => ({
      id: "rate_" + r.currency.toLowerCase(),
      title: CURRENCY[r.currency],
      unit: "per US$1, middle of the bank's buying and selling rates",
      value: num(r.per_usd, r.per_usd < 2 ? 4 : 2),
      raw: r.per_usd,
      period: r.date,
      first: "2024-04-08",
      source: "rbz",
      url: r.source_url,
      csv: null,
      readAt: r.retrieved_at,
    }));
// The last rate the Reserve Bank published in each month since the ZiG began.
function zigByMonth(f) {
  const last = new Map();
  for (const r of f.zig || []) {
    const k = r.date.slice(0, 7);
    if (!last.has(k) || last.get(k).date < r.date) last.set(k, r);
  }
  return [...last.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}
function zigYearAgo(f, now) {
  const y = String(Number(now.date.slice(0, 4)) - 1) + now.date.slice(4);
  const before = (f.zig || []).filter((r) => r.date <= y);
  const r = before.sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  // Only a rate from about a year ago, not the nearest one a gap in the record leaves.
  return r && Date.parse(y) - Date.parse(r.date) < 15 * 864e5 ? r : null;
}

/* ── Each page's answer, rows and extra tables ─────────────── */
const usdBn = (v) => "US$" + big(v);
const THE = new Set([
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Bahamas",
  "Netherlands",
]);
const PAGES = {
  "": (f) => {
    const zig = zigNow(f);
    const growth = ind(f, "gdp_growth", "wb");
    const gdp = ind(f, "gdp_usd", "wb");
    const petrol = at(f, "energy", "fuel_petrol_usd");
    return {
      answer: [
        zig && rateText(zig),
        cpiText(),
        growth &&
          gdp &&
          growth.period === gdp.period &&
          `The economy grew ${growth.text} in ${growth.period}, to ${gdp.text}, according to the World Bank.`,
        petrol &&
          `Petrol was ${petrol.text} a litre at the prices ZERA listed on ${dateText(petrol.period)}.`,
      ],
      rows: [
        ...rateRows(f, ["ZWG"]),
        ...cpiRows(),
        ...indRows(f, "gdp_growth"),
        ...indRows(f, "gdp_usd"),
        ...topicRows(f, "cost_of_living"),
        ...topicRows(f, "energy", ["fuel_petrol_usd", "fuel_diesel_usd"]),
      ],
    };
  },

  growth: (f) => {
    const g = ind(f, "gdp_growth", "wb");
    const gi = ind(f, "gdp_growth", "imf");
    const w = ind(f, "gdp_usd", "wb");
    const i = ind(f, "gdp_usd", "imf");
    const d = ind(f, "government_debt", "imf");
    return {
      answer: [
        g &&
          `Zimbabwe's economy grew ${g.text} in ${g.period}, according to the World Bank${gi && gi.period === g.period ? (gi.text === g.text ? " and the IMF" : `; the IMF puts it at ${gi.text}`) : ""}.`,
        w &&
          `It was worth ${w.text} in ${w.period} by the World Bank's figure${i && i.period === w.period ? ` and ${i.text} by the IMF's` : ""}.`,
        cpiText(),
        d &&
          `Government debt was ${d.text} of GDP in ${d.period}, according to the IMF.`,
      ],
      rows: [
        ...indRows(f, "gdp_growth", { forecast: true }),
        ...indRows(f, "gdp_usd", { forecast: true }),
        ...cpiRows(),
        ...indRows(f, "inflation", { forecast: true }),
        ...indRows(f, "government_debt", { forecast: true }),
        ...indRows(f, "current_account"),
        ...indRows(f, "exports"),
      ],
    };
  },

  neighbours: (f) => {
    const codes = Object.keys(NEIGHBOURS);
    const measures = REGION.map((id) => {
      const d = f.inds[id];
      if (!d) return null;
      const pts = d.points.filter((p) => p.source === "wb" && p.value != null);
      const has = (y, c) => pts.find((p) => p.year === y && p.country === c);
      const year = [...new Set(pts.map((p) => p.year))]
        .sort((a, b) => b - a)
        .find((y) => codes.every((c) => has(y, c)));
      if (!year) return null;
      return {
        id,
        title: d.title,
        unit: d.unit,
        year,
        cells: codes.map((c) => WORDS[IND_FMT[id]](has(year, c).value)),
        point: { ...has(year, "ZWE"), first: String(pts[0].year) },
      };
    }).filter(Boolean);
    const g = measures.find((m) => m.id === "gdp_growth");
    const p = measures.find((m) => m.id === "gdp_per_person");
    const others = (m) =>
      list(
        codes.slice(1).map((c, n) => `${m.cells[n + 1]} in ${NEIGHBOURS[c]}`),
      );
    return {
      answer: [
        g &&
          `Zimbabwe's economy grew ${g.cells[0]} in ${g.year}, against ${others(g)}, according to the World Bank.`,
        p &&
          `GDP per person was ${p.cells[0]} in Zimbabwe in ${p.year}, against ${others(p)}.`,
      ],
      rows: measures.map((m) =>
        row(m.id, m.title, m.unit, IND_FMT[m.id], m.point),
      ),
      hideRows: true,
      tables: [
        {
          caption:
            "Zimbabwe and its neighbours, in the latest year with a figure for all five (World Bank)",
          head: ["Measure", "Year", ...Object.values(NEIGHBOURS)],
          body: measures.map((m) => [
            { text: m.title, small: m.unit, csv: `/data/${m.id}.csv` },
            m.year,
            ...m.cells,
          ]),
        },
      ],
    };
  },

  "cost-of-living": (f) => {
    const all = at(f, "cost_of_living", "pdl_tcpl");
    const food = at(f, "cost_of_living", "pdl_fpl");
    return {
      answer: [
        all &&
          `One person in Zimbabwe needed ${all.text} a month for food and other basics ${inOn(all.period)}, according to ZIMSTAT's poverty datum lines.`,
        food && `Food alone took ${food.text} ${inOn(food.period)}.`,
      ],
      rows: topicRows(f, "cost_of_living"),
    };
  },

  tourism: (f) => {
    const t = TOURISM_LATEST;
    const spend = at(f, "tourism", "tourism_receipts");
    return {
      answer: [
        `Zimbabwe had ${big(t.lastYear.arrivals)} tourist arrivals in ${t.lastYear.year}, ${num(t.lastYear.yoy)}% more than the year before, according to ZIMSTAT.`,
        spend &&
          `Visitors spent ${spend.text} in ${spend.period}, the latest year the World Bank has published.`,
      ],
      rows: [
        ...indRows(f, "tourist_arrivals").filter((r) => r.source === "zimstat"),
        ...topicRows(f, "tourism"),
      ],
    };
  },

  "exchange-rates": (f) => {
    const now = zigNow(f);
    const ago = now && zigYearAgo(f, now);
    const months = zigByMonth(f);
    return {
      answer: [
        now && rateText(now),
        now &&
          now.bid &&
          now.ask &&
          `That is the middle of its buying rate, ZiG ${num(now.bid, 2)}, and its selling rate, ZiG ${num(now.ask, 2)}.`,
        ago &&
          `A year earlier, on ${dateText(ago.date)}, the rate was ZiG ${num(ago.per_usd, 2)}.`,
      ],
      rows: [...rateRows(f), ...indRows(f, "fx_official")],
      tables: months.length
        ? [
            {
              caption:
                "ZiG per US dollar on the last day of each month with a rate, since the ZiG began (Reserve Bank of Zimbabwe)",
              head: ["Month", "Date of the rate", "ZiG per US$1"],
              body: months.map((r) => [
                dateText(r.date.slice(0, 7)),
                dateText(r.date),
                num(r.per_usd, 2),
              ]),
            },
          ]
        : [],
    };
  },

  "interest-rates": (f) => {
    const g = (id) => at(f, "money", id);
    const [lo, hi, clo, chi, slo, shi] = [
      "lending_individual_min",
      "lending_individual_max",
      "lending_corporate_min",
      "lending_corporate_max",
      "deposit_savings_min",
      "deposit_savings_max",
    ].map(g);
    const m3 = g("money_m3_yoy");
    return {
      answer: [
        lo &&
          hi &&
          clo &&
          chi &&
          `Banks in Zimbabwe charged people between ${lo.text} and ${hi.text} a year to borrow in ZiG ${inOn(hi.period)}, and companies between ${clo.text} and ${chi.text}, according to the Reserve Bank.`,
        slo &&
          shi &&
          `Savings accounts paid ${slo.text} to ${shi.text} ${inOn(shi.period)}.`,
        m3 &&
          `The money supply was ${m3.text} larger ${inOn(m3.period)} than a year earlier.`,
      ],
      rows: topicRows(f, "money"),
    };
  },

  trade: (f) => {
    const t = f.trade;
    if (!t || !t.top.length) return { answer: [], rows: [] };
    const total = (p) => usdBn(p.total_usd);
    return {
      answer: [
        `Zimbabwe's biggest trading partners in ${t.year} were ${list(t.top.slice(0, 3).map((p) => `${THE.has(p.partner_name) ? "the " : ""}${p.partner_name} (${total(p)})`))}, by exports plus imports, according to the IMF.`,
      ],
      rows: [
        {
          id: "trade_partners",
          title: "Zimbabwe's trade by partner country",
          unit: "US dollars a year, exports and imports",
          value: total(t.top[0]),
          raw: t.top[0].total_usd,
          period: String(t.year),
          first: "2010",
          source: "imf-imts",
        },
      ],
      hideRows: true,
      tables: [
        {
          caption: `Zimbabwe's ten biggest trading partners in ${t.year}, goods only (International Monetary Fund)`,
          head: ["Partner", "Exports to", "Imports from", "Both ways"],
          body: t.top.map((p) => [
            p.partner_name,
            p.exports_usd == null ? "Not reported" : usdBn(p.exports_usd),
            p.imports_usd == null ? "Not reported" : usdBn(p.imports_usd),
            total(p),
          ]),
          note: "Many of these are worked out by the IMF from what the partner country reported, so they can differ from Zimbabwe's own count.",
        },
      ],
    };
  },

  mining: (f) => {
    const gold = at(f, "mining", "mining_gold");
    const pgm = at(f, "mining", "mining_pgm");
    const gems = at(f, "mining", "mining_diamonds");
    const share = at(f, "mining", "mining_export_share");
    return {
      answer: [
        gold &&
          pgm &&
          gems &&
          `Zimbabwe mined ${gold.text} of gold, ${pgm.text} of platinum-group metals and ${gems.text} of diamonds in ${gold.period}, the latest year the US Geological Survey has published.`,
        share &&
          `Ores and metals, not counting gold and diamonds, made up ${share.text} of the goods it sold abroad in ${share.period}, according to the World Bank.`,
      ],
      rows: topicRows(f, "mining"),
    };
  },

  "money-flows": (f) => {
    const r = ind(f, "remittances", "wb");
    const d = ind(f, "fdi", "wb");
    const t = TOURISM_LATEST.lastYear;
    return {
      answer: [
        r &&
          `Zimbabweans abroad sent home ${r.text} in ${r.period}, according to the World Bank.`,
        d && `Foreign companies invested ${d.text} in ${d.period}.`,
        `The country had ${big(t.arrivals)} tourist arrivals in ${t.year}, according to ZIMSTAT.`,
      ],
      rows: [
        ...indRows(f, "remittances"),
        ...indRows(f, "fdi"),
        ...indRows(f, "tourist_arrivals"),
      ],
    };
  },

  farming: (f) => {
    const c = at(f, "farming", "cereal_production");
    const s = at(f, "farming", "agriculture_share");
    const t = at(f, "farming", "tobacco_sold");
    const p = at(f, "farming", "tobacco_price");
    return {
      answer: [
        c &&
          `Zimbabwe harvested ${c.text} of maize, wheat and other cereals in ${c.period}, according to the World Bank.`,
        s &&
          `Farming, forestry and fishing made up ${s.text} of the economy in ${s.period}.`,
        t &&
          p &&
          `Tobacco sales had reached ${t.text} by ${dateText(t.period)}, at an average of ${p.text} a kilogram, according to TIMB.`,
      ],
      rows: topicRows(f, "farming"),
    };
  },

  budget: (f) => {
    const debt = at(f, "government", "government_debt", "imf");
    const bal = at(f, "government", "gov_balance", "imf");
    const int = at(f, "government", "interest_payments");
    const next =
      debt &&
      forecastFor(
        topicSeries(f, "government", "government_debt").points,
        new Date().getUTCFullYear(),
      );
    return {
      answer: [
        debt &&
          `Zimbabwe's government debt was ${debt.text} of GDP in ${debt.period}, according to the IMF${next ? `, which forecasts ${WORDS.pct(next.value)} for ${next.year}` : ""}.`,
        bal &&
          `The budget ${bal.value >= 0 ? "surplus" : "gap"} was ${WORDS.pct(Math.abs(bal.value))} of GDP in ${bal.period}.`,
        int &&
          `Interest on the debt took ${int.text} of its revenue in ${int.period}, the latest year the World Bank has published.`,
      ],
      rows: topicRows(f, "government"),
    };
  },

  "fuel-and-power": (f) => {
    const g = (id) => at(f, "energy", id);
    const [pu, pz, du, dz] = [
      "fuel_petrol_usd",
      "fuel_petrol_zwg",
      "fuel_diesel_usd",
      "fuel_diesel_zwg",
    ].map(g);
    const level = g("kariba_level");
    const water = g("kariba_storage");
    return {
      answer: [
        pu &&
          du &&
          `Petrol was ${pu.text}${pz ? ` (${pz.text})` : ""} a litre and diesel ${du.text}${dz ? ` (${dz.text})` : ""} at the prices ZERA listed on ${dateText(pu.period)}.`,
        level &&
          water &&
          `Lake Kariba stood at ${level.text} above sea level on ${dateText(level.period)}, with ${water.text} of its usable water.`,
      ],
      rows: topicRows(f, "energy"),
    };
  },

  provinces: () => {
    const all = Object.entries(PROVINCES).sort(
      (a, b) => b[1].pop2022 - a[1].pop2022,
    );
    const people = all.reduce((n, [, p]) => n + p.pop2022, 0);
    const poorest = [...all].sort((a, b) => b[1].poor - a[1].poor)[0];
    const src = (id, title, unit, s, period) => ({
      id,
      title,
      unit,
      period,
      source: "zimstat",
      url: s.url,
    });
    return {
      answer: [
        `Zimbabwe had ${big(people)} people at the 2022 census. ${all[0][0]} is the biggest province, with ${big(all[0][1].pop2022)}.`,
        `Poverty was highest in ${poorest[0]}, where ${num(poorest[1].poor)}% of people were below the poverty line in the 2017 survey, according to ZIMSTAT.`,
      ],
      rows: [
        src(
          "population",
          "Population by province",
          "people",
          PROVINCE_SOURCES.population,
          "2022",
        ),
        src(
          "poverty",
          "Poverty by province",
          "% of people",
          PROVINCE_SOURCES.poverty,
          "2017",
        ),
      ],
      hideRows: true,
      tables: [
        {
          caption:
            "Zimbabwe's provinces: people at the 2022 census and poverty in the 2017 survey (ZIMSTAT)",
          head: [
            "Province",
            "People, 2022",
            "Change since 2012",
            "People per km²",
            "Below the poverty line, 2017",
            "Below the food poverty line, 2017",
          ],
          body: all.map(([name, p]) => [
            name,
            num(p.pop2022, 0),
            num(((p.pop2022 - p.pop2012) / p.pop2012) * 100) + "%",
            num(p.pop2022 / p.areaKm2, 0),
            num(p.poor) + "%",
            num(p.extreme) + "%",
          ]),
        },
      ],
    };
  },

  weather: (f) => {
    const seen = (f.cities || []).filter((c) => c.temp != null && c.time);
    if (!seen.length) return { answer: [], rows: [] };
    const when = (t) => `${t.slice(11, 16)} on ${dateText(t)}`;
    const h = seen.find((c) => c.city === "Harare") || seen[0];
    return {
      answer: [
        `It was ${num(h.temp, 0)}°C in ${h.city} at ${when(h.time)}, from Mukoko Weather.`,
      ],
      rows: [],
      tables: [
        {
          caption:
            "Weather in Zimbabwe's provincial capitals when this page was last refreshed (Mukoko Weather)",
          head: ["Town", "Province", "Temperature", "Humidity", "Time"],
          body: seen.map((c) => [
            c.city,
            c.province,
            num(c.temp, 0) + "°C",
            c.humidity == null ? "" : num(c.humidity, 0) + "%",
            when(c.time),
          ]),
        },
      ],
    };
  },

  "other-perspectives": () => {
    const c = CHINA_FINANCE;
    return {
      answer: [
        `China committed US$${num(c.totalUsdBn)} billion of development finance to ${c.projects} projects in Zimbabwe from ${c.period}, ${c.loanShare}% of it as loans, according to AidData.`,
        cpiText(),
      ],
      rows: [
        ...cpiRows(),
        {
          id: "china_finance",
          title: "Chinese development finance",
          unit: `committed, ${c.prices}`,
          value: `US$${num(c.totalUsdBn)} billion`,
          raw: c.totalUsdBn * 1e9,
          period: c.period,
          first: "2000",
          source: "aiddata",
          url: c.url,
        },
      ],
    };
  },
};

// A page's words and tables from its figures, or null when there are none.
export function describe(slug, f) {
  const make = PAGES[slug];
  if (!make || !f) return null;
  try {
    const d = make(f);
    const answer = d.answer.filter(Boolean);
    return answer.length || d.rows.length
      ? { tables: [], hideRows: false, ...d, answer }
      : null;
  } catch (err) {
    // A figure in a shape we don't expect must never take the page down.
    console.error(`No figures written for /${slug}`, err);
    return null;
  }
}

/* ── HTML ──────────────────────────────────────────────────── */
export const answerHtml = (d) =>
  d && d.answer.length
    ? `<p class="ssr-summary">${d.answer.map(esc).join(" ")}</p>`
    : "";

const csvLink = (href, title) =>
  ` <a href="${esc(href)}" download aria-label="${esc(title)}, download as CSV">CSV</a>`;
function rowsTable(rows) {
  const body = rows
    .map((r) => {
      const p = PUBLISHERS[r.source] || {};
      return (
        `<tr><th scope="row">${esc(r.title)}<small>${esc(r.unit)}</small></th>` +
        `<td>${esc(r.value)}</td>` +
        `<td>${esc(dateText(r.period))}${r.forecast ? " (forecast)" : ""}</td>` +
        `<td><a href="${esc(r.url || p.url)}">${esc(p.name || r.source)}</a>${r.csv ? csvLink(r.csv, r.title) : ""}</td></tr>`
      );
    })
    .join("");
  return `<div class="tbl-wrap"><table><thead><tr><th scope="col">Measure</th><th scope="col">Figure</th><th scope="col">Date</th><th scope="col">Source</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
function plainTable(t) {
  const cell = (c, i) => {
    const v = typeof c === "object" ? c : { text: c };
    const inner =
      esc(v.text) +
      (v.small ? `<small>${esc(v.small)}</small>` : "") +
      (v.csv ? csvLink(v.csv, v.text) : "");
    return i === 0 ? `<th scope="row">${inner}</th>` : `<td>${inner}</td>`;
  };
  return `<div class="tbl-wrap"><table><caption>${esc(t.caption)}</caption><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.body.map((r) => `<tr>${r.map(cell).join("")}</tr>`).join("")}</tbody></table></div>${t.note ? `<p class="meta-line">${esc(t.note)}</p>` : ""}`;
}
const mail = `<a href="mailto:${CONTACT}?subject=Zimbabwe%20economy%20data">${CONTACT}</a>`;
export function figuresHtml(d) {
  if (!d || !(d.rows.length || d.tables.length)) return "";
  const open = d.rows.some((r) => r.csv);
  return (
    `<section id="figures" aria-labelledby="h-figures"><div class="sec-head"><h2 id="h-figures">Latest figures</h2>` +
    `<p>The newest figure published for each measure, with the date it covers and where it comes from. Some publishers run years behind, so check the date.</p></div>` +
    `<div class="card">` +
    (d.hideRows || !d.rows.length ? "" : rowsTable(d.rows)) +
    d.tables.map(plainTable).join("") +
    `<p class="meta-line">${open ? "The CSV links hold the full history, free to reuse with credit. " : ""}Quoting a figure? Name its source and date, and link to this page. <a href="/sources#figures">How you can use the data</a>.</p>` +
    `</div></section>`
  );
}

// The sources page's own table: each publisher, its terms and whether its figures can be
// downloaded here, and who to write to.
export function dataUseHtml() {
  const names = new Set();
  const body = Object.values(PUBLISHERS)
    .filter((p) => !names.has(p.name) && names.add(p.name))
    .map(
      (p) =>
        `<tr><th scope="row"><a href="${esc(p.url)}">${esc(p.name)}</a></th><td>${p.licenceUrl ? `<a href="${esc(p.licenceUrl)}">${esc(p.licence)}</a>` : esc(p.licence)}</td><td>${esc(p.terms)}</td><td>${p.open ? "CSV below, or the data API" : p.api ? "From the data API" : "Shown on the page only"}</td></tr>`,
    )
    .join("");
  const files = Object.entries(OPEN_FILES)
    .map(
      ([id, title]) =>
        `<li><a href="/data/${id}.csv" download>${esc(title)}</a></li>`,
    )
    .join("");
  return (
    `<section id="figures" aria-labelledby="h-figures"><div class="sec-head"><h2 id="h-figures">Use the data</h2>` +
    `<p>You can quote any figure on this site: name its source and date, and link to the page it's on. All of them but fuel prices and the weather are also in the <a href="https://api.travel-info.co.zw/docs">free data API</a>, as CSV for a spreadsheet or JSON for a program, with no key. If you need something else for a newsroom, a class, a company or an app, write to ${mail}.</p></div>` +
    `<div class="card"><div class="tbl-wrap"><table><caption>What each publisher allows, checked on 1 January 2027</caption><thead><tr><th scope="col">Publisher</th><th scope="col">Licence</th><th scope="col">In short</th><th scope="col">Take the figures</th></tr></thead><tbody>${body}</tbody></table></div></div>` +
    `<div class="card"><h3>Downloads</h3><p class="meta-line">Each file holds the full history in CSV, with the source and licence on every row.</p><ul class="file-list">${files}</ul></div></section>`
  );
}

// The turning points, as the browser script draws them.
export const eventsHtml = () =>
  EVENTS.map(
    (e) =>
      `<li><div class="yr">${e.year}</div><div><p><b>${esc(e.title)}. </b>${esc(e.text)}</p><div class="src">${esc(e.date)}. Source: <a href="${esc(e.url)}">${esc(e.source)}</a></div></div></li>`,
  ).join("");

/* ── Downloads ─────────────────────────────────────────────── */
// Series whose publisher lets anyone pass them on: the World Bank's, all CC BY 4.0 by their own
// metadata, and the US Geological Survey's, which are in the public domain.
const REGION_FILES = new Set([
  ...REGION,
  "agriculture_share",
  "electricity_access",
  "mining_export_share",
]);
export const OPEN_FILES = {
  gdp_growth: "GDP growth, Zimbabwe and neighbours",
  inflation: "Inflation, yearly, Zimbabwe and neighbours",
  gdp_usd: "GDP in US dollars",
  gdp_per_person: "GDP per person, Zimbabwe and neighbours",
  current_account: "Current account balance",
  exports: "Exports, share of GDP",
  fx_official: "Official exchange rate, yearly average since 1960",
  tourist_arrivals: "Tourist arrivals to 2020",
  tourism_receipts: "What visitors spend, to 2020",
  tourism_receipts_exports: "Tourism's share of exports, to 2020",
  tourism_spend_abroad: "What Zimbabweans spend on trips abroad, to 2020",
  remittances: "Money sent home",
  remittances_gdp: "Money sent home, share of GDP, Zimbabwe and neighbours",
  fdi: "Foreign direct investment",
  fdi_gdp: "Foreign direct investment, share of GDP, Zimbabwe and neighbours",
  cereal_production: "Cereal harvest",
  agriculture_share: "Farming's share of the economy, Zimbabwe and neighbours",
  electricity_access: "People with electricity, Zimbabwe and neighbours",
  lending_rate: "Bank lending rate, yearly average",
  deposit_rate: "Bank deposit rate, yearly average",
  broad_money: "Broad money, share of GDP",
  interest_payments: "Interest on government debt, share of revenue",
  mining_gold: "Gold output",
  mining_pgm: "Platinum-group metals output",
  mining_platinum: "Platinum output",
  mining_palladium: "Palladium output",
  mining_chromite: "Chrome ore output",
  mining_ferrochrome: "Ferrochrome output",
  mining_nickel: "Nickel output",
  mining_diamonds: "Diamond output",
  mining_lithium: "Lithium ore output",
  mining_coal: "Coal output",
  mining_export_share:
    "Ores and metals, share of goods exports, Zimbabwe and neighbours",
};
// Topic ids that differ from the file they come from.
const FILE_OF = { tourism_arrivals: "tourist_arrivals" };
export const fileFor = (id) =>
  OPEN_FILES[id]
    ? id
    : FILE_OF[id] && OPEN_FILES[FILE_OF[id]]
      ? FILE_OF[id]
      : null;
export function csvPath(id) {
  if (!Object.hasOwn(OPEN_FILES, id)) return null;
  const country = REGION_FILES.has(id)
    ? Object.keys(NEIGHBOURS).join(",")
    : "ZWE";
  // The survey's series have no other source, so only the World Bank's need naming.
  const source =
    id.startsWith("mining_") && id !== "mining_export_share"
      ? ""
      : "&source=wb";
  return `/v1/indicators/${id}?country=${country}${source}&format=csv`;
}

/* ── Dataset descriptions (schema.org) ─────────────────────── */
export function datasets(page, d) {
  if (!d) return [];
  const url = `${ORIGIN}/${page.slug}`;
  const bySource = Map.groupBy(
    d.rows.filter((r) => !r.forecast),
    (r) => r.source,
  );
  return [...bySource].map(([source, rows]) => {
    const p = PUBLISHERS[source];
    const starts = rows
      .map((r) => r.first)
      .filter(Boolean)
      .sort();
    // The end of the period: "2026-11", or the 2023 of "2000 to 2023".
    const ends = rows
      .map((r) => /\d{4}(-\d{2}){0,2}$/.exec(String(r.period))?.[0])
      .filter(Boolean)
      .sort();
    const titles = [...new Set(rows.map((r) => r.title))];
    const read = rows
      .map((r) => r.readAt)
      .filter(Boolean)
      .sort()
      .pop();
    const span =
      starts.length && ends.length
        ? `${starts[0]}/${ends.at(-1)}`
        : ends.at(-1);
    const files = [...new Set(rows.map((r) => r.csv).filter(Boolean))];
    return {
      "@type": "Dataset",
      "@id": `${url}#data-${source}`,
      name: `${page.h1}: Zimbabwe figures from ${p.name}`,
      description:
        `${titles.join("; ")}. Published by ${p.name} and shown on Zim Economy with the date each figure covers.` +
        (starts.length && ends.length
          ? ` From ${dateText(starts[0])} to ${dateText(ends.at(-1))}.`
          : ""),
      url,
      isBasedOn: p.url,
      creator: { "@type": "Organization", name: p.name, url: p.url },
      creditText: p.name,
      license: p.licenceUrl || `${ORIGIN}/sources#figures`,
      spatialCoverage: { "@type": "Place", name: "Zimbabwe" },
      ...(span ? { temporalCoverage: span } : {}),
      variableMeasured: rows.map((r) => ({
        "@type": "PropertyValue",
        name: r.title,
        description: `${r.unit}, ${dateText(r.period)}`,
        ...(r.raw == null ? {} : { value: +r.raw.toPrecision(10) }),
      })),
      isAccessibleForFree: true,
      ...(read ? { dateModified: read } : {}),
      ...(files.length
        ? {
            distribution: files.map((href) => ({
              "@type": "DataDownload",
              encodingFormat: "text/csv",
              contentUrl: ORIGIN + href,
            })),
          }
        : {}),
    };
  });
}
