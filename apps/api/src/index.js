// Zimbabwe data API, at api.travel-info.co.zw.
//
// Public side (default export): open, read-only /v1 endpoints described by the OpenAPI spec at
// /openapi.json, with docs at /docs. Every request is checked against the spec, limited to
// 120 a minute per address, cached at the edge with an ETag, and counted without personal data.
//
// Private side (the `Internal` entrypoint): reachable only from other Workers through a service
// binding (entrypoint "Internal"), or from outside Cloudflare through Cloudflare Access with a
// service token at /internal/*. It serves the daily rates, the raw tables and the bulk exports.
//
// Scheduled jobs: every hour the Reserve Bank's official rates (and its archive, a few days at a
// time); every six hours the private rate snapshot, ZIMSTAT's release pages and the day's weather;
// every night the full World Bank and IMF history and the R2 export.
//
// The training switch: sources.allow_training, with per-series exceptions in training_overrides.
// The exports and the private side read it on every run; see the README for the one-line flip.
import { WorkerEntrypoint } from "cloudflare:workers";
import { SPEC } from "./openapi.js";
import { PRIVATE_SPEC } from "./openapi-private.js";
import {
  OPEN_INDICATORS,
  OPEN_SOURCES,
  OPEN_SOURCE_LIST,
  OPEN_SPEC,
} from "./open.js";
import { CHINA_FINANCE_ROWS, PROVINCE_ROWS } from "./datasets.js";
import {
  INDICATORS,
  TOPICS,
  CATALOG_VERSION,
  COUNTRIES,
  PUBLIC_RATE_SOURCES,
  SERIES_IDS,
} from "./catalog.js";
import {
  loadIndicators,
  loadRates,
  loadRbz,
  loadWeatherDaily,
  loadTrade,
  loadPages,
  loadStats,
  ingestPushed,
  PUSHED_SOURCES,
  checkReleases,
  exportAll,
  TABLE_SQL,
  TABLE_ORDER,
  FLAG,
} from "./load.js";
import { tradePartners, tradeSeries, PARTNER_NAMES } from "./trade.js";
import DOCS from "./docs.html";
import TERMS from "./terms.html";

const LIMIT_PER_MINUTE = 120;
const MAX_URL_LENGTH = 2048;
// Part of every cache key: bump it when an answer changes shape or meaning, so a new deploy never
// serves an older one.
const ANSWER_VERSION = "3";
const TIME_LIMIT_MS = 10_000;

// How long each answer may be cached: browsers (max-age) and Cloudflare's edge (s-maxage).
const CACHE = {
  listIndicators: [3600, 21600],
  getIndicator: [3600, 21600],
  listEvents: [86400, 86400],
  listSources: [86400, 86400],
  listReleases: [900, 3600],
  getStatus: [60, 300],
  getStats: [300, 300],
  getRates: [900, 3600],
  getLatestRates: [300, 900],
  getRatesPrivate: [900, 3600],
  getLatestRatesPrivate: [300, 900],
  listTradePartners: [3600, 21600],
  getMining: [3600, 21600],
  getTopic: [3600, 21600],
  getTrade: [3600, 21600],
  listProvinces: [86400, 86400],
  getChinaFinance: [86400, 86400],
  getTraining: [60, 60],
  getTrainingExport: [3600, 21600],
  listExports: [900, 3600],
  getExport: [3600, 21600],
  rawTable: [900, 3600],
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "If-None-Match, X-API-Key, Content-Type",
  "access-control-expose-headers": "ETag, Retry-After, X-RateLimit-Limit",
  "access-control-max-age": "86400",
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...CORS,
      ...extra,
    },
  });
}
const fail = (status, error, detail, extra) =>
  json(detail ? { error, detail } : { error }, status, {
    "cache-control": "no-store",
    ...extra,
  });

/* ── Request validation from the OpenAPI spec ─────────────────────── */
function compile(spec, side) {
  return Object.entries(spec.paths).map(([path, item]) => {
    const names = [];
    const re = new RegExp(
      "^" +
        path.replace(/\{(\w+)\}/g, (_, n) => {
          names.push(n);
          return "([^/]+)";
        }) +
        "$",
    );
    return { path, re, names, op: item.get, side };
  });
}
const PUBLIC_ROUTES = compile(SPEC, "public");
const PRIVATE_ROUTES = compile(PRIVATE_SPEC, "private");
// Everyone's, once PUBLIC_ACCESS is "open": only the series in open.js.
const OPEN_ROUTES = compile(OPEN_SPEC, "open");

// Which sources a side may read, as SQL for a WHERE clause. The names come from open.js, never
// from a request.
const SOURCES_FOR = {
  public: "source IN (SELECT id FROM sources WHERE public = 1)",
  open: `source IN (${OPEN_SOURCES.map((id) => `'${id}'`).join(", ")})`,
};

function checkValue(p, raw) {
  const s = p.schema || {};
  let v = raw;
  if (s.type === "integer") {
    if (!/^-?\d+$/.test(raw))
      return { error: `${p.name} must be a whole number` };
    v = Number(raw);
    if (s.minimum != null && v < s.minimum)
      return { error: `${p.name} must be at least ${s.minimum}` };
    if (s.maximum != null && v > s.maximum)
      return { error: `${p.name} must be at most ${s.maximum}` };
  } else if (s.type === "boolean") {
    if (raw !== "true" && raw !== "false")
      return { error: `${p.name} must be true or false` };
    v = raw === "true";
  } else {
    if (s.enum && !s.enum.includes(raw))
      return { error: `${p.name} must be one of: ${s.enum.join(", ")}` };
    if (s.pattern && !new RegExp(s.pattern).test(raw))
      return { error: `${p.name} isn't in the expected form` };
    if (raw.length > 200) return { error: `${p.name} is too long` };
  }
  return { value: v };
}

function match(routes, url) {
  for (const r of routes) {
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const params = {};
    const defs = r.op.parameters || [];
    for (const [i, n] of r.names.entries()) {
      const def = defs.find((d) => d.in === "path" && d.name === n);
      const got = checkValue(def, decodeURIComponent(m[i + 1]));
      if (got.error) return { error: got.error, status: 404 };
      params[n] = got.value;
    }
    const allowed = new Set(
      defs.filter((d) => d.in === "query").map((d) => d.name),
    );
    for (const k of new Set(url.searchParams.keys())) {
      if (!allowed.has(k))
        return { error: `Unknown parameter: ${k}`, status: 400 };
      if (url.searchParams.getAll(k).length > 1)
        return { error: `${k} is given more than once`, status: 400 };
    }
    for (const d of defs.filter((d) => d.in === "query")) {
      const raw = url.searchParams.get(d.name);
      if (raw === null) {
        if (d.schema && d.schema.default !== undefined)
          params[d.name] = d.schema.default;
        continue;
      }
      const got = checkValue(d, raw);
      if (got.error) return { error: got.error, status: 400 };
      params[d.name] = got.value;
    }
    return { route: r, params };
  }
  return null;
}

/* ── Handlers ─────────────────────────────────────────────────────── */
const TOPIC_NOTES = {
  tourism:
    "Tourism figures come from the World Bank, which takes them from UN Tourism; they run a few years behind and can stop when a country stops reporting. The Zimbabwe Tourism Authority publishes newer counts only as PDF reports.",
  money:
    "Monthly bank rates and money supply come from the Reserve Bank's tables, which run a month or two behind; banks quote a range, so each rate has a lowest and a highest. The World Bank's yearly averages sit beside them.",
  cost_of_living:
    "ZIMSTAT's poverty datum lines: what one person needs a month for food alone, and for food and other basics. A household of five needs about five times as much. ZIMSTAT also publishes each province's lines.",
  mining:
    "Production volumes come from the USGS Minerals Yearbook, which runs two to three years behind. US dollar export values by mineral aren't included: the only source that has them, UN Comtrade, doesn't allow republishing.",
};
// Training fields are Nyuchi's own policy, so the public side shows each source without them.
const PUBLIC_SOURCE_COLS =
  "id, name, publisher, url, licence, licence_url, attribution, note";
async function sourcesById(env, side) {
  if (side === "open")
    return Object.fromEntries(OPEN_SOURCE_LIST.map((s) => [s.id, s]));
  const cols = side === "private" ? "*" : PUBLIC_SOURCE_COLS;
  const { results } = await env.DB.prepare(`SELECT ${cols} FROM sources`).all();
  return Object.fromEntries(results.map((s) => [s.id, s]));
}
const pick = (all, ids) =>
  Object.fromEntries(
    [...new Set(ids)].filter((id) => all[id]).map((id) => [id, all[id]]),
  );

async function rates(env, p, side, sourcesAllowed) {
  const where = [
    "currency = ?",
    `source IN (${sourcesAllowed.map(() => "?").join(",")})`,
  ];
  const args = [p.currency, ...sourcesAllowed];
  if (p.from) {
    where.push("date >= ?");
    args.push(p.from);
  }
  if (p.to) {
    where.push("date <= ?");
    args.push(p.to);
  }
  const { results } = await env.DB.prepare(
    `SELECT date, currency, per_usd, bid, ask, source, source_url, retrieved_at FROM fx_rates WHERE ${where.join(" AND ")} ORDER BY date, source`,
  )
    .bind(...args)
    .all();
  const used = pick(
    await sourcesById(env, side),
    results.map((r) => r.source),
  );
  if (p.format === "csv")
    return { csv: toCsv(results, used), name: `rates-${p.currency}.csv` };
  return {
    data: results,
    sources: used,
    meta: { count: results.length, unit: `${p.currency} per US dollar` },
  };
}
async function latestRates(env, side, sourcesAllowed) {
  const list = sourcesAllowed.map(() => "?").join(",");
  const { results } = await env.DB.prepare(
    `SELECT f.date, f.currency, f.per_usd, f.bid, f.ask, f.source, f.source_url, f.retrieved_at FROM fx_rates f JOIN (SELECT currency, source, MAX(date) AS d FROM fx_rates WHERE source IN (${list}) GROUP BY currency, source) m ON m.currency = f.currency AND m.source = f.source AND m.d = f.date ORDER BY f.currency, f.source`,
  )
    .bind(...sourcesAllowed)
    .all();
  return {
    data: results,
    sources: pick(
      await sourcesById(env, side),
      results.map((r) => r.source),
    ),
  };
}

// Figures entered by hand from a publisher's release, which don't need the database.
async function held(env, side, p, rows, name) {
  const used = pick(
    await sourcesById(env, side),
    rows.map((r) => r.source),
  );
  if (p.format === "csv") return { csv: toCsv(rows, used), name };
  return { data: rows, sources: used, meta: { count: rows.length } };
}

const H = {
  async listIndicators(env, p, side) {
    const { results } = await env.DB.prepare(
      `SELECT indicator, source, country, MIN(year) AS first_year, MAX(year) AS last_year, COUNT(*) AS n, MAX(retrieved_at) AS retrieved_at FROM observations WHERE ${SOURCES_FOR[side] || SOURCES_FOR.public} GROUP BY indicator, source, country`,
    ).all();
    // The public version lists only what it can answer with.
    const list =
      side === "open"
        ? OPEN_INDICATORS.filter((i) =>
            results.some((r) => r.indicator === i.id),
          )
        : INDICATORS;
    const data = list.map((i) => ({
      id: i.id,
      title: i.title,
      unit: i.unit,
      frequency: i.frequency || "annual",
      url: `https://api.travel-info.co.zw/v1/indicators/${i.id}`,
      coverage: results
        .filter((r) => r.indicator === i.id)
        .map(({ indicator, ...r }) => r),
    }));
    return { data };
  },

  async getIndicator(env, p, side) {
    const ind = INDICATORS.find((i) => i.id === p.id);
    const countries = p.country.split(",");
    const where = [
      `indicator = ?`,
      `country IN (${countries.map(() => "?").join(",")})`,
    ];
    const args = [p.id, ...countries];
    if (SOURCES_FOR[side]) where.push(SOURCES_FOR[side]);
    if (p.source) {
      where.push("source = ?");
      args.push(p.source);
    }
    if (p.from) {
      where.push("year >= ?");
      args.push(p.from);
    }
    if (p.to) {
      where.push("year <= ?");
      args.push(p.to);
    }
    if (p.forecasts === false) where.push("forecast = 0");
    const { results } = await env.DB.prepare(
      `SELECT country, source, period, year, value, forecast, source_code, source_url, retrieved_at FROM observations WHERE ${where.join(" AND ")} ORDER BY country, source, period`,
    )
      .bind(...args)
      .all();
    const data = results.map((r) => ({ ...r, forecast: !!r.forecast }));
    const used = pick(
      await sourcesById(env, side),
      data.map((r) => r.source),
    );
    if (p.format === "csv")
      return { csv: toCsv(data, used), name: `zimbabwe-${ind.id}.csv` };
    return {
      indicator: {
        id: ind.id,
        title: ind.title,
        unit: ind.unit,
        frequency: ind.frequency || "annual",
      },
      data,
      sources: used,
      meta: {
        count: data.length,
        countries: Object.fromEntries(countries.map((c) => [c, COUNTRIES[c]])),
        generated_at: new Date().toISOString(),
      },
    };
  },

  async listEvents(env) {
    const { results } = await env.DB.prepare(
      "SELECT * FROM events ORDER BY year",
    ).all();
    return { data: results };
  },

  async listSources(env, p, side) {
    return {
      data: Object.values(await sourcesById(env, side)).sort((a, b) =>
        a.id.localeCompare(b.id),
      ),
    };
  },

  async listReleases(env) {
    const { results } = await env.DB.prepare(
      "SELECT * FROM releases ORDER BY id",
    ).all();
    return {
      data: results.map((r) => ({ ...r, newer: !!r.newer, ok: !!r.ok })),
    };
  },

  async getStatus(env) {
    const { results } = await env.DB.prepare(
      "SELECT job, MAX(started_at) AS last_run, (SELECT ok FROM loads l2 WHERE l2.job = l.job ORDER BY id DESC LIMIT 1) AS last_ok, (SELECT MAX(finished_at) FROM loads l3 WHERE l3.job = l.job AND ok = 1) AS last_success FROM loads l GROUP BY job",
    ).all();
    const zig = await env.DB.prepare(
      "SELECT MIN(date) AS first, MAX(date) AS last, COUNT(*) AS days FROM fx_rates WHERE source = 'rbz' AND currency = 'ZWG'",
    ).first();
    return {
      data: results.map((r) => ({ ...r, last_ok: r.last_ok === 1 })),
      zig_rate_history: zig,
      now: new Date().toISOString(),
    };
  },

  async getStats(env, p) {
    const since = new Date(Date.now() - p.days * 86400e3)
      .toISOString()
      .slice(0, 10);
    const q = (sql) =>
      env.DB.prepare(sql)
        .bind(since)
        .all()
        .then((r) => r.results);
    const [total, byEndpoint, byReferrer, byDay] = await Promise.all([
      q(
        "SELECT SUM(calls) AS calls, SUM(CASE WHEN cache = 'hit' THEN calls ELSE 0 END) AS cache_hits FROM usage_daily WHERE day >= ?",
      ),
      q(
        "SELECT endpoint, SUM(calls) AS calls FROM usage_daily WHERE day >= ? GROUP BY endpoint ORDER BY calls DESC LIMIT 50",
      ),
      q(
        "SELECT referrer, SUM(calls) AS calls FROM usage_daily WHERE day >= ? GROUP BY referrer ORDER BY calls DESC LIMIT 50",
      ),
      q(
        "SELECT day, SUM(calls) AS calls FROM usage_daily WHERE day >= ? GROUP BY day ORDER BY day",
      ),
    ]);
    return {
      since,
      days: p.days,
      total: total[0],
      by_endpoint: byEndpoint,
      by_referrer: byReferrer,
      by_day: byDay,
      note: "Counts only. No addresses, query strings or user agents are stored.",
    };
  },

  // Every series in one topic (mining, farming, energy and so on) for Zimbabwe in one answer,
  // each with its history, latest value and sources. /v1/mining is the same as /v1/topics/mining.
  getMining: (env, p, side) => H.getTopic(env, { ...p, topic: "mining" }, side),
  async getTopic(env, p, side) {
    const inds = (side === "open" ? OPEN_INDICATORS : INDICATORS).filter(
      (i) => i.group === p.topic,
    );
    const ids = inds.map((i) => i.id);
    if (!ids.length) return { status: 404, error: "No such topic" };
    const { results } = await env.DB.prepare(
      `SELECT indicator, source, period, year, value, forecast, source_code, source_url, retrieved_at FROM observations WHERE country = 'ZWE' AND indicator IN (${ids.map(() => "?").join(",")})${SOURCES_FOR[side] ? ` AND ${SOURCES_FOR[side]}` : ""} ORDER BY indicator, period`,
    )
      .bind(...ids)
      .all();
    const data = inds.map((i) => {
      const pts = results
        .filter((r) => r.indicator === i.id)
        .map((r) => ({ ...r, forecast: !!r.forecast }));
      // The latest figure is the newest that has happened, never an IMF forecast, and its change
      // is against the same source's figure before it.
      const actual = pts.filter((r) => !r.forecast);
      const last = actual[actual.length - 1] || null;
      const prev =
        (last &&
          actual.filter((r) => r.source === last.source).slice(-2, -1)[0]) ||
        null;
      return {
        id: i.id,
        title: i.title,
        unit: i.unit,
        fmt: i.fmt,
        frequency: i.frequency || "annual",
        latest: last && {
          period: last.period,
          year: last.year,
          value: last.value,
          source: last.source,
          change_pct:
            prev && prev.value
              ? +(
                  ((last.value - prev.value) / Math.abs(prev.value)) *
                  100
                ).toFixed(1)
              : null,
        },
        points: pts.map(({ indicator, ...r }) => r),
      };
    });
    const used = pick(
      await sourcesById(env, side),
      results.map((r) => r.source),
    );
    if (p.format === "csv")
      return { csv: toCsv(results, used), name: `zimbabwe-${p.topic}.csv` };
    return {
      topic: p.topic,
      data,
      sources: used,
      meta: TOPIC_NOTES[p.topic] ? { note: TOPIC_NOTES[p.topic] } : {},
    };
  },

  async listTradePartners(env, p, side) {
    const out = await tradePartners(env, p);
    if (out.error) return out;
    return {
      ...out,
      sources: pick(await sourcesById(env, side), ["imf-imts"]),
      meta: { unit: "US dollars" },
    };
  },

  async listProvinces(env, p, side) {
    return held(env, side, p, PROVINCE_ROWS, "zimbabwe-provinces.csv");
  },
  async getChinaFinance(env, p, side) {
    return held(env, side, p, CHINA_FINANCE_ROWS, "zimbabwe-china-finance.csv");
  },

  async getTrade(env, p, side) {
    if (!p.partner)
      return { status: 400, error: "partner is required, such as ZAF,ARE,CHN" };
    const rows = await tradeSeries(env, p);
    const used = pick(
      await sourcesById(env, side),
      rows.map((r) => r.source),
    );
    if (p.format === "csv")
      return {
        csv: toCsv(rows, used),
        name: `zimbabwe-trade-${p.partner.replace(/,/g, "-")}.csv`,
      };
    // One entry per partner and year, with the balance worked out.
    const byKey = {};
    for (const r of rows) {
      const k = `${r.partner}|${r.year}`;
      byKey[k] ||= {
        partner: r.partner,
        partner_name: r.partner_name,
        year: r.year,
        exports_usd: null,
        imports_usd: null,
        derivation: {},
        source: r.source,
        source_url: r.source_url,
        retrieved_at: r.retrieved_at,
      };
      byKey[k][r.flow === "export" ? "exports_usd" : "imports_usd"] =
        r.value_usd;
      byKey[k].derivation[r.flow] = r.derivation;
    }
    const data = Object.values(byKey).map((r) => ({
      ...r,
      balance_usd:
        r.exports_usd != null && r.imports_usd != null
          ? r.exports_usd - r.imports_usd
          : null,
    }));
    return {
      data,
      sources: used,
      meta: {
        count: data.length,
        unit: "US dollars; exports free on board, imports including freight and insurance",
        partners: Object.fromEntries(
          p.partner.split(",").map((c) => [c, PARTNER_NAMES[c] || c]),
        ),
        note: "derivation M means the figure was worked out from what the partner country reported.",
      },
    };
  },

  // Official rates: the public side serves only the Reserve Bank's.
  getRates: (env, p, side) => rates(env, p, side, PUBLIC_RATE_SOURCES),
  getLatestRates: (env, p, side) => latestRates(env, side, PUBLIC_RATE_SOURCES),

  // Private
  getRatesPrivate: (env, p) =>
    rates(env, p, "private", p.source ? [p.source] : ["rbz", "er-api"]),
  getLatestRatesPrivate: (env) =>
    latestRates(env, "private", ["rbz", "er-api"]),

  // The switch as it stands: each source's flag, the per-series exceptions, and the flag in force
  // for every series and source that holds data.
  async getTraining(env) {
    const [srcs, overrides, series] = await Promise.all([
      env.DB.prepare(
        "SELECT id, publisher, licence, allow_training, last_reviewed, training_note FROM sources ORDER BY id",
      ).all(),
      env.DB.prepare(
        "SELECT * FROM training_overrides ORDER BY source, series",
      ).all(),
      env.DB.prepare(
        `SELECT series, source, rows, ${FLAG("x.series", "x")} AS allow_training FROM (
           SELECT indicator AS series, source, COUNT(*) AS rows FROM observations GROUP BY indicator, source
           UNION ALL SELECT 'fx_rates', source, COUNT(*) FROM fx_rates GROUP BY source
           UNION ALL SELECT 'weather_daily', source, COUNT(*) FROM weather_daily GROUP BY source
           UNION ALL SELECT 'trade_partners', source, COUNT(*) FROM trade_partners GROUP BY source
         ) x JOIN sources s ON s.id = x.source ORDER BY series, source`,
      ).all(),
    ]);
    const b = (r) => ({ ...r, allow_training: !!r.allow_training });
    return {
      sources: srcs.results.map(b),
      overrides: overrides.results.map(b),
      series: series.results.map(b),
      series_ids: SERIES_IDS,
      note: "Change a flag with SQL on the D1 database; see the README. The next export and every private call use it at once.",
    };
  },

  async listExports(env) {
    const obj =
      env.EXPORTS && (await env.EXPORTS.get("exports/latest/manifest.json"));
    if (!obj)
      return {
        status: 404,
        error: "No export has been written yet. The first runs tonight.",
      };
    return JSON.parse(await obj.text());
  },
  async getExport(env, p) {
    const obj =
      env.EXPORTS && (await env.EXPORTS.get("exports/latest/" + p.file));
    if (!obj)
      return { status: 404, error: "No such file in the latest export" };
    return {
      stream: obj.body,
      type: obj.httpMetadata && obj.httpMetadata.contentType,
      name: p.file,
    };
  },
  async getTrainingExport(env, p) {
    const obj =
      env.EXPORTS &&
      (await env.EXPORTS.get("exports/latest/training/" + p.file));
    if (!obj)
      return {
        status: 404,
        error: "No such file in the latest training export",
      };
    return {
      stream: obj.body,
      type: obj.httpMetadata && obj.httpMetadata.contentType,
      name: `training-${p.file}`,
    };
  },
  async rawTable(env, p) {
    const base = TABLE_SQL[p.table] || "SELECT * FROM loads";
    const where =
      p.training && TABLE_SQL[p.table] ? " WHERE allow_training = 1" : "";
    const { results } = await env.DB.prepare(
      `SELECT * FROM (${base})${where} ORDER BY ${TABLE_ORDER[p.table] || "id"} LIMIT ? OFFSET ?`,
    )
      .bind(p.limit, p.offset)
      .all();
    return {
      data: results,
      meta: {
        table: p.table,
        limit: p.limit,
        offset: p.offset,
        count: results.length,
        training_only: !!p.training,
      },
    };
  },
};

function toCsv(rows, sources) {
  const cell = (v) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const withLicence = rows.map((r) => {
    const s = sources[r.source] || {};
    return { ...r, licence: s.licence || "", attribution: s.attribution || "" };
  });
  if (!withLicence.length) return "";
  const cols = Object.keys(withLicence[0]);
  return (
    [
      cols.join(","),
      ...withLicence.map((r) => cols.map((c) => cell(r[c])).join(",")),
    ].join("\n") + "\n"
  );
}

async function etagOf(text) {
  const d = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return (
    '"' +
    [...new Uint8Array(d)]
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("") +
    '"'
  );
}

// Run a matched operation and shape its answer: JSON or CSV, ETag, Cache-Control, 304s.
async function respond(request, env, route, params) {
  const id = route.op.operationId;
  const out = await H[id](env, params, route.side);
  if (out && out.status && out.error) return fail(out.status, out.error);
  // A topic with no figures yet is cached for a minute only, so its first load shows up soon.
  const empty =
    out &&
    Array.isArray(out.data) &&
    out.topic &&
    !out.data.some((d) => d.points && d.points.length);
  const [maxAge, sMaxAge] = empty ? [60, 60] : CACHE[id] || [60, 60];
  const cc = `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge}`;
  if (out && out.stream) {
    return new Response(out.stream, {
      headers: {
        "content-type": out.type || "application/octet-stream",
        "content-disposition": `attachment; filename="${out.name}"`,
        "cache-control": cc,
        ...CORS,
      },
    });
  }
  const text = out && out.csv !== undefined ? out.csv : JSON.stringify(out);
  const type =
    out && out.csv !== undefined
      ? "text/csv; charset=utf-8"
      : "application/json; charset=utf-8";
  const etag = await etagOf(text);
  const headers = { "content-type": type, "cache-control": cc, etag, ...CORS };
  if (out && out.csv !== undefined)
    headers["content-disposition"] = `attachment; filename="${out.name}"`;
  const inm = request.headers.get("if-none-match");
  if (
    inm &&
    inm
      .split(",")
      .map((s) => s.trim())
      .includes(etag)
  )
    return new Response(null, { status: 304, headers });
  return new Response(request.method === "HEAD" ? null : text, { headers });
}

function withTimeout(promise) {
  let t;
  const timer = new Promise((_, rej) => {
    t = setTimeout(() => rej(new Error("timeout")), TIME_LIMIT_MS);
  });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

// Shared checks for both sides: method, URL length, no request body.
function precheck(request, url) {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET" && request.method !== "HEAD")
    return fail(405, "Only GET and HEAD are supported", null, {
      allow: "GET, HEAD, OPTIONS",
    });
  if (request.url.length > MAX_URL_LENGTH)
    return fail(414, "The address is too long");
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 0 || request.headers.get("transfer-encoding"))
    return fail(413, "Requests can't carry a body");
  return null;
}

/* ── Usage counting: no addresses, query strings or user agents ─────── */
const BOT =
  /bot|crawl|spider|slurp|curl|wget|python|httpclient|okhttp|go-http|axios|node-fetch|java\//i;
function recordUsage(env, ctx, request, endpoint, status, cache, ms) {
  let referrer = "none";
  const ref = request.headers.get("referer") || request.headers.get("origin");
  if (ref) {
    try {
      referrer = new URL(ref).hostname.slice(0, 100);
    } catch {
      referrer = "invalid";
    }
  }
  const kind = BOT.test(request.headers.get("user-agent") || "")
    ? "bot"
    : "human";
  const country = (request.cf && request.cf.country) || "XX";
  try {
    if (env.USAGE)
      env.USAGE.writeDataPoint({
        blobs: [endpoint, String(status), cache, referrer, country, kind],
        doubles: [ms],
        indexes: [endpoint.slice(0, 96)],
      });
  } catch {
    /* counting must never break a request */
  }
  const day = new Date().toISOString().slice(0, 10);
  ctx.waitUntil(
    env.DB.prepare(
      "INSERT INTO usage_daily (day, endpoint, referrer, status, cache, calls) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (day, endpoint, referrer, status, cache) DO UPDATE SET calls = calls + 1",
    )
      .bind(day, endpoint, referrer, status, cache)
      .run()
      .catch(() => null),
  );
}

// Make sure the database has been filled at least once (the first deploy has no data yet).
// Until a full load has worked, answers aren't cached, so an empty first answer can't stick.
async function ensureLoaded(env, ctx) {
  const row = await env.DB.prepare(
    "SELECT SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS done, SUM(CASE WHEN started_at > ? THEN 1 ELSE 0 END) AS running FROM loads WHERE job = 'indicators'",
  )
    .bind(new Date(Date.now() - 15 * 60e3).toISOString())
    .first();
  if (!row || (!row.done && !row.running))
    ctx.waitUntil(
      Promise.all([
        loadIndicators(env),
        loadRates(env),
        checkReleases(env),
        loadRbz(env),
        loadWeatherDaily(env),
      ]),
    );
  // Jobs added after launch get their first run the same way, without waiting for the night.
  const trade = await env.DB.prepare(
    "SELECT SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS done, SUM(CASE WHEN started_at > ? THEN 1 ELSE 0 END) AS running FROM loads WHERE job = 'trade'",
  )
    .bind(new Date(Date.now() - 15 * 60e3).toISOString())
    .first();
  if (!trade || (!trade.done && !trade.running)) ctx.waitUntil(loadTrade(env));
  const pages = await env.DB.prepare(
    "SELECT SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS done, SUM(CASE WHEN started_at > ? THEN 1 ELSE 0 END) AS running FROM loads WHERE job = 'pages'",
  )
    .bind(new Date(Date.now() - 15 * 60e3).toISOString())
    .first();
  if (!pages || (!pages.done && !pages.running)) ctx.waitUntil(loadPages(env));
  const stats = await env.DB.prepare(
    "SELECT SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS done, SUM(CASE WHEN started_at > ? THEN 1 ELSE 0 END) AS running FROM loads WHERE job = 'stats'",
  )
    .bind(new Date(Date.now() - 15 * 60e3).toISOString())
    .first();
  if (!stats || (!stats.done && !stats.running)) ctx.waitUntil(loadStats(env));
  // Indicators added since the last full run load on the first request after the deploy,
  // instead of waiting for the night.
  if (row && row.done && !row.running) {
    const last = await env.DB.prepare(
      "SELECT detail FROM loads WHERE job = 'indicators' AND ok = 1 ORDER BY id DESC LIMIT 1",
    ).first();
    if (!(
      last &&
      last.detail &&
      last.detail.includes(`"catalog":"${CATALOG_VERSION}"`)
    ))
      ctx.waitUntil(loadIndicators(env));
  }
  return !!(row && row.done);
}

async function serve(request, env, ctx, routes, { publicSide }) {
  const url = new URL(request.url);
  const pre = precheck(request, url);
  if (pre) return pre;
  const m = match(routes, url);
  if (!m) return fail(404, "No such endpoint", "See /docs and /openapi.json");
  if (m.error)
    return fail(
      m.status,
      m.error,
      "See /docs for the parameters each endpoint takes",
    );
  const endpoint = m.route.path.replace(/\{(\w+)\}/g, (_, n) => m.params[n]);
  const started = Date.now();

  // Edge cache, keyed by the normalised address (parameters sorted) and the side that answers, so
  // one side's answer is never served to another.
  const cache = caches.default;
  const side = routes[0].side;
  const keyUrl = new URL(
    url.origin +
      { public: "", private: "/__internal", open: "/__open" }[side] +
      url.pathname,
  );
  [...url.searchParams.entries()]
    .sort()
    .forEach(([k, v]) => keyUrl.searchParams.append(k, v));
  keyUrl.searchParams.append("_answer", ANSWER_VERSION);
  const key = new Request(keyUrl.toString());
  const hit = await cache.match(key);
  if (hit) {
    const inm = request.headers.get("if-none-match");
    const etag = hit.headers.get("etag");
    const res =
      inm &&
      etag &&
      inm
        .split(",")
        .map((s) => s.trim())
        .includes(etag)
        ? new Response(null, { status: 304, headers: hit.headers })
        : hit;
    if (publicSide)
      recordUsage(
        env,
        ctx,
        request,
        endpoint,
        res.status,
        "hit",
        Date.now() - started,
      );
    return res;
  }
  let res,
    loaded = false;
  try {
    loaded = await ensureLoaded(env, ctx);
    res = await withTimeout(respond(request, env, m.route, m.params));
  } catch (err) {
    res =
      String(err && err.message) === "timeout"
        ? fail(503, "The request took too long", "Try again shortly")
        : fail(503, "The data isn't available just now", "Try again shortly");
  }
  if (res.status === 200 && request.method === "GET" && loaded)
    ctx.waitUntil(cache.put(key, res.clone()));
  if (publicSide)
    recordUsage(
      env,
      ctx,
      request,
      endpoint,
      res.status,
      "miss",
      Date.now() - started,
    );
  return res;
}

/* ── Access check for the private side reached from outside Cloudflare ── */
async function accessOk(request, env) {
  const jwt = request.headers.get("cf-access-jwt-assertion");
  if (!jwt || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  try {
    const [h, p, s] = jwt.split(".");
    const dec = (x) =>
      JSON.parse(atob(x.replace(/-/g, "+").replace(/_/g, "/")));
    const header = dec(h),
      payload = dec(p);
    const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!aud.includes(env.ACCESS_AUD) || payload.exp * 1000 < Date.now())
      return false;
    const certs = await fetch(
      `https://${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`,
      { cf: { cacheTtl: 3600 } },
    ).then((r) => r.json());
    const jwk = certs.keys.find((k) => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const sig = Uint8Array.from(
      atob(s.replace(/-/g, "+").replace(/_/g, "/")),
      (c) => c.charCodeAt(0),
    );
    return crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      sig,
      new TextEncoder().encode(h + "." + p),
    );
  } catch {
    return false;
  }
}

function internalRequest(request) {
  // /internal/v1/... from outside maps to /v1/... on the private routes.
  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/^\/internal/, "");
  return new Request(url.toString(), request);
}

// Who may use the public side. PUBLIC_ACCESS = "open" (set since 1 January 2027) gives everyone the
// public version in open.js and nothing else. "sites", the fallback, answers only pages on
// travel-info.co.zw and its subdomains, told apart by the browser's Origin or Referer header, and
// everyone else gets a 403; setting it closes the public version again. Other Workers use the
// Internal binding and are not affected.
const SITE_DOMAIN = "travel-info.co.zw";
function siteOrigin(request) {
  const raw = request.headers.get("origin") || request.headers.get("referer");
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const host = u.hostname;
    if (u.protocol !== "https:") return null;
    if (host === SITE_DOMAIN || host.endsWith(`.${SITE_DOMAIN}`))
      return u.origin;
  } catch {
    // An address that does not parse is not one of the sites.
  }
  return null;
}
function forOrigin(res, origin) {
  const headers = new Headers(res.headers);
  headers.set("access-control-allow-origin", origin);
  headers.append("vary", "Origin");
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

// The hourly run also loads trade if no load has worked in the last day, so a failed nightly
// attempt (the IMF's API is sometimes unreachable) is made up within the hour.
async function retryTrade(env) {
  const ok = await env.DB.prepare(
    "SELECT 1 AS ok FROM loads WHERE job = 'trade' AND ok = 1 AND started_at > ? LIMIT 1",
  )
    .bind(new Date(Date.now() - 24 * 3600e3).toISOString())
    .first();
  if (!ok) await loadTrade(env);
}

// Documents pushed by the ingestion pipeline on Fly for the publishers that refuse Cloudflare's
// network (see ingestPushed in load.js). POST /ingest/{source} with the raw page or file as the
// body, "Authorization: Bearer <INGEST_TOKEN>" and "X-Fetched-At: <ISO time it was read>".
// Answers 404 while the INGEST_TOKEN secret isn't set, so the route doesn't exist until then.
const MAX_PUSH_BYTES = 8 * 1024 * 1024;
async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(x, y);
}
async function ingest(request, env, url) {
  const token = (env.INGEST_TOKEN || "").trim();
  const source = url.pathname.slice("/ingest/".length);
  if (!token || !PUSHED_SOURCES.includes(source))
    return fail(404, "No such endpoint", "See /docs and /openapi.json");
  if (request.method !== "POST")
    return fail(405, "Use POST", "This route takes a pushed document");
  const auth = request.headers.get("authorization") || "";
  if (
    !auth.startsWith("Bearer ") ||
    !(await sameSecret(auth.slice(7).trim(), token))
  )
    return fail(401, "Not authorised", "Send the ingest token");
  if (Number(request.headers.get("content-length") || 0) > MAX_PUSH_BYTES)
    return fail(413, "Too large", "Documents are limited to 8 MB");
  const body = await request.text();
  if (body.length > MAX_PUSH_BYTES)
    return fail(413, "Too large", "Documents are limited to 8 MB");
  const out = await ingestPushed(
    env,
    source,
    body,
    request.headers.get("x-fetched-at"),
  );
  // The reason a document was refused stays in the loads row (fly:<source>), not in the answer.
  const answer = out.ok
    ? { ok: true, rows: out.rows }
    : { ok: false, error: "The document could not be read" };
  return new Response(JSON.stringify(answer), {
    status: out.ok ? 200 : 422,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ingest/")) return ingest(request, env, url);
    if ((env.PUBLIC_ACCESS || "sites") !== "open") {
      if (url.pathname === "/robots.txt")
        return new Response("User-agent: *\nDisallow: /\n", {
          headers: { "content-type": "text/plain" },
        });
      if (!url.pathname.startsWith("/internal/")) {
        const origin = siteOrigin(request);
        if (!origin)
          return fail(
            403,
            "This API is not public yet",
            "It serves the travel-info.co.zw sites only",
          );
        return forOrigin(await worker.open(request, env, ctx, url), origin);
      }
    }
    return worker.open(request, env, ctx, url);
  },

  async open(request, env, ctx, url) {
    const page = { "/": DOCS, "/docs": DOCS, "/terms": TERMS }[
      url.pathname.replace(/(.)\/$/, "$1")
    ];
    if (page) {
      return new Response(page, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=3600",
          "x-content-type-options": "nosniff",
        },
      });
    }
    const isOpen = env.PUBLIC_ACCESS === "open";
    if (url.pathname === "/openapi.json")
      return json(isOpen ? OPEN_SPEC : SPEC, 200, {
        "cache-control": "public, max-age=3600",
      });
    if (url.pathname === "/robots.txt")
      return new Response("User-agent: *\nAllow: /\n", {
        headers: { "content-type": "text/plain" },
      });

    // Private side from outside Cloudflare: Cloudflare Access must have let the request through
    // with a service token, and the Worker checks Access's signed token itself as well.
    if (url.pathname.startsWith("/internal/")) {
      if (!(await accessOk(request, env))) return fail(403, "Not available");
      return serve(internalRequest(request), env, ctx, PRIVATE_ROUTES, {
        publicSide: false,
      });
    }

    // Per-address limit on the public side. The address is used for counting only and not stored.
    if (env.RATE_LIMITER && request.method !== "OPTIONS") {
      const ip = request.headers.get("cf-connecting-ip") || "unknown";
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success)
        return fail(
          429,
          "Too many requests",
          `The limit is ${LIMIT_PER_MINUTE} a minute per address`,
          {
            "retry-after": "60",
            "x-ratelimit-limit": String(LIMIT_PER_MINUTE),
          },
        );
    }
    return serve(request, env, ctx, isOpen ? OPEN_ROUTES : PUBLIC_ROUTES, {
      publicSide: true,
    });
  },

  async scheduled(event, env, ctx) {
    if (event.cron === "30 1 * * *")
      ctx.waitUntil(
        loadIndicators(env)
          .then(() => loadTrade(env))
          .then(() => loadStats(env))
          .then(() => exportAll(env)),
      );
    else if (event.cron === "15 * * * *")
      ctx.waitUntil(Promise.all([loadRbz(env), retryTrade(env)]));
    else
      ctx.waitUntil(
        Promise.all([
          loadRates(env),
          checkReleases(env),
          loadWeatherDaily(env),
          loadPages(env),
        ]),
      );
  },
};

export default worker;

// Other Workers in the account bind to this with { service: "zimbabwe-data-api", entrypoint: "Internal" }.
// Requests through it skip the public rate limit and can reach both the public and private routes.
export class Internal extends WorkerEntrypoint {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/openapi.json") return json(PRIVATE_SPEC);
    const routes = match(PRIVATE_ROUTES, url) ? PRIVATE_ROUTES : PUBLIC_ROUTES;
    return serve(request, this.env, this.ctx, routes, { publicSide: false });
  }
}
