// Scheduled jobs: fill D1 from the publishers, snapshot the rates, watch ZIMSTAT,
// and write the nightly bulk files to R2. Every job writes a row to `loads`.
import {
  SOURCES,
  INDICATORS,
  CURRENCIES,
  CAPITALS,
  CATALOG_VERSION,
} from "./catalog.js";
import { DATASETS, EVENTS, RELEASES_SHOWN } from "./datasets.js";
import {
  imtsRows,
  imtsSnapshotRows,
  TRADE_SQL,
  TRADE_UPSERT,
  TRADE_DDL,
} from "./trade.js";
import TRADE_SNAPSHOT from "./trade-snapshot.json" with { type: "json" };
import SOURCE_COPIES from "./source-copies.json" with { type: "json" };
import {
  parseZeraFuel,
  parseKaribaLevels,
  parseTimbTicker,
} from "./parse-pages.js";
import { readXlsx } from "./xlsx.js";
import {
  findPdlLinks,
  parsePdl,
  findRbzLinks,
  parseLending,
  parseDeposit,
  parseMoney,
} from "./parse-xlsx.js";

const UA = {
  "user-agent": "zimbabwe-data-api/1.0 (+https://api.travel-info.co.zw)",
  accept: "application/json",
};
const FIRST_YEAR = 1960;
const LAST_YEAR = 2035;

async function getJson(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
  return r.json();
}
async function getText(url) {
  const r = await fetch(url, { headers: { ...UA, accept: "text/html" } });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).host}`);
  return r.text();
}

async function track(env, job, fn) {
  const started = new Date().toISOString();
  const { meta } = await env.DB.prepare(
    "INSERT INTO loads (job, started_at) VALUES (?, ?)",
  )
    .bind(job, started)
    .run();
  const id = meta.last_row_id;
  try {
    const { rows, detail } = await fn();
    await env.DB.prepare(
      "UPDATE loads SET finished_at = ?, ok = 1, rows = ?, detail = ? WHERE id = ?",
    )
      .bind(
        new Date().toISOString(),
        rows,
        detail ? JSON.stringify(detail) : null,
        id,
      )
      .run();
    return { ok: true, rows, detail };
  } catch (err) {
    await env.DB.prepare(
      "UPDATE loads SET finished_at = ?, ok = 0, detail = ? WHERE id = ?",
    )
      .bind(new Date().toISOString(), String((err && err.message) || err), id)
      .run();
    return { ok: false, error: String((err && err.message) || err) };
  }
}

// D1 allows 100 bound values per statement, so rows are inserted ten at a time,
// and the statements go in one batch per 200.
async function insertMany(env, sql, cols, rows, conflict) {
  const per = Math.floor(100 / cols);
  const stmts = [];
  for (let i = 0; i < rows.length; i += per) {
    const chunk = rows.slice(i, i + per);
    const values = chunk
      .map(() => "(" + Array(cols).fill("?").join(",") + ")")
      .join(",");
    stmts.push(
      env.DB.prepare(`${sql} VALUES ${values} ${conflict}`).bind(
        ...chunk.flat(),
      ),
    );
  }
  for (let i = 0; i < stmts.length; i += 200)
    await env.DB.batch(stmts.slice(i, i + 200));
  return rows.length;
}

const OBS_SQL =
  "INSERT INTO observations (indicator, source, country, period, year, value, forecast, source_code, source_url, retrieved_at)";
const OBS_UPSERT =
  "ON CONFLICT (indicator, source, country, period) DO UPDATE SET value = excluded.value, forecast = excluded.forecast, source_code = excluded.source_code, source_url = excluded.source_url, retrieved_at = excluded.retrieved_at";

async function wbRows(ind, s, now) {
  const url = `https://api.worldbank.org/v2/country/${s.countries.join(";")}/indicator/${s.code}?format=json&date=${FIRST_YEAR}:${LAST_YEAR}&per_page=2000`;
  const data = await getJson(url);
  const rows = Array.isArray(data) && Array.isArray(data[1]) ? data[1] : [];
  const page = `https://data.worldbank.org/indicator/${s.code}`;
  return rows
    .filter((r) => r.value !== null && s.countries.includes(r.countryiso3code))
    .map((r) => [
      ind.id,
      "wb",
      r.countryiso3code,
      String(r.date),
      Number(r.date),
      r.value * (s.scale || 1),
      0,
      s.code,
      page,
      now,
    ]);
}

async function imfRows(ind, s, now) {
  const url = `https://www.imf.org/external/datamapper/api/v1/${s.code}/${s.countries.join("/")}`;
  const data = await getJson(url);
  const thisYear = new Date().getUTCFullYear();
  const page = `https://www.imf.org/external/datamapper/${s.code}@WEO`;
  const out = [];
  for (const c of s.countries) {
    const row =
      data && data.values && data.values[s.code] && data.values[s.code][c];
    if (!row) continue;
    for (const [y, v] of Object.entries(row)) {
      const year = Number(y);
      if (v === null || year < FIRST_YEAR || year > LAST_YEAR) continue;
      out.push([
        ind.id,
        "imf",
        c,
        String(year),
        year,
        v * (s.scale || 1),
        year >= thisYear ? 1 : 0,
        s.code,
        page,
        now,
      ]);
    }
  }
  return out;
}

function staticRows(ind, s, now) {
  return (DATASETS[s.dataset] || []).map((p) => [
    ind.id,
    s.source,
    "ZWE",
    p.period,
    p.year,
    p.value * (s.scale || 1),
    0,
    s.dataset,
    p.url,
    now,
  ]);
}

export async function loadCatalog(env) {
  // allow_training, last_reviewed and training_note are written only when a source is new: after
  // that the database holds them, so a flip made in SQL survives every deploy and nightly load.
  const src = SOURCES.map((s) => [
    s.id,
    s.name,
    s.publisher,
    s.url,
    s.licence,
    s.licence_url,
    s.attribution,
    s.public ? 1 : 0,
    s.allow_training ? 1 : 0,
    s.last_reviewed,
    s.training_note,
    s.note,
  ]);
  await insertMany(
    env,
    "INSERT INTO sources (id, name, publisher, url, licence, licence_url, attribution, public, allow_training, last_reviewed, training_note, note)",
    12,
    src,
    "ON CONFLICT (id) DO UPDATE SET name = excluded.name, publisher = excluded.publisher, url = excluded.url, licence = excluded.licence, licence_url = excluded.licence_url, attribution = excluded.attribution, public = excluded.public, note = excluded.note",
  );
  const inds = INDICATORS.map((i) => [
    i.id,
    i.title,
    i.unit,
    i.frequency || "annual",
    i.fmt,
  ]);
  await insertMany(
    env,
    "INSERT INTO indicators (id, title, unit, frequency, description)",
    5,
    inds,
    "ON CONFLICT (id) DO UPDATE SET title = excluded.title, unit = excluded.unit, frequency = excluded.frequency, description = excluded.description",
  );
  const ev = EVENTS.map((e) => [
    `${e.year}-${e.short.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
    e.year,
    e.date,
    e.short,
    e.title,
    e.text,
    e.source,
    e.url,
  ]);
  await env.DB.prepare("DELETE FROM events").run();
  await insertMany(
    env,
    "INSERT INTO events (id, year, date, short, title, text, source, url)",
    8,
    ev,
    // Two jobs can start together on the first request after a deploy, each rewriting the
    // events; without this the second insert fails on the first one's rows.
    "ON CONFLICT (id) DO UPDATE SET year = excluded.year, date = excluded.date, short = excluded.short, title = excluded.title, text = excluded.text, source = excluded.source, url = excluded.url",
  );
  return src.length + inds.length + ev.length;
}

// The full World Bank and IMF history, plus the hand-entered ZIMSTAT series. Series are fetched
// six at a time, so a first load started by a request finishes inside its 30-second window.
export function loadIndicators(env) {
  return track(env, "indicators", async () => {
    await loadCatalog(env);
    const now = new Date().toISOString();
    const jobs = INDICATORS.flatMap((ind) =>
      ind.series.map((s) => ({ ind, s })),
    );
    const failed = [];
    let rows = 0,
      next = 0;
    const worker = async () => {
      while (next < jobs.length) {
        const { ind, s } = jobs[next++];
        try {
          const r =
            s.source === "wb"
              ? await wbRows(ind, s, now)
              : s.source === "imf"
                ? await imfRows(ind, s, now)
                : staticRows(ind, s, now);
          rows += await insertMany(env, OBS_SQL, 10, r, OBS_UPSERT);
        } catch (err) {
          failed.push(
            `${ind.id}/${s.source}: ${String((err && err.message) || err)}`,
          );
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (failed.length && !rows) throw new Error(failed.join("; "));
    return {
      rows,
      detail: {
        catalog: CATALOG_VERSION,
        ...(failed.length ? { failed } : {}),
      },
    };
  });
}

// Zimbabwe's trade with every partner since 2010, from the IMF. Run nightly; both flows are
// reloaded whole, so revisions the IMF makes to earlier years come through.
export function loadTrade(env) {
  return track(env, "trade", async () => {
    await loadCatalog(env);
    await env.DB.batch(TRADE_DDL.map((sql) => env.DB.prepare(sql)));
    const now = new Date().toISOString();
    // The IMF's API sometimes fails the TLS handshake with Cloudflare (HTTP 525), so try a few
    // times, a few seconds apart, before giving up until the next hourly run.
    const fetchText = async (url) => {
      let last;
      for (let i = 0; i < 3; i++) {
        if (i) await new Promise((r) => setTimeout(r, 3000 * i));
        const r = await fetch(url, {
          headers: { ...UA, accept: "application/xml" },
        });
        if (r.ok) return r.text();
        last = `HTTP ${r.status} from ${new URL(url).host}`;
        if (r.status < 500) break;
      }
      throw new Error(last);
    };
    let rows = 0;
    const years = {};
    const fromCopy = [];
    let liveError = null;
    for (const flow of ["export", "import"]) {
      let r;
      try {
        r = await imtsRows(flow, now, fetchText);
      } catch (err) {
        // Live figures replace the copy whenever the IMF answers; the copy only fills an empty table.
        liveError = String((err && err.message) || err);
        const have = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM trade_partners WHERE flow = ? AND source = 'imf-imts'",
        )
          .bind(flow)
          .first();
        if (have && have.n) continue;
        r = imtsSnapshotRows(flow, TRADE_SNAPSHOT);
        fromCopy.push(flow);
      }
      rows += await insertMany(env, TRADE_SQL, 10, r, TRADE_UPSERT);
      years[flow] = r.reduce((a, x) => Math.max(a, x[0]), 0);
    }
    if (!rows && liveError) throw new Error(liveError);
    if (!rows) throw new Error("The IMF returned no trade figures");
    return {
      rows,
      detail: {
        latest: years,
        ...(fromCopy.length
          ? {
              from_copy: fromCopy,
              copy_read_at: TRADE_SNAPSHOT.retrieved_at,
              live_error: liveError,
            }
          : {}),
      },
    };
  });
}

// Some publishers' sites (ZIMSTAT, the Reserve Bank, ZERA, the Zambezi River Authority, TIMB)
// often refuse connections from Cloudflare's network. When one can't be reached and the database
// holds nothing yet from that source, the copy read on the date in source-copies.json is loaded
// instead, with that date as its retrieval time. A later live read replaces it value by value.
async function copyRows(env, source) {
  const list = SOURCE_COPIES.sources[source];
  if (!list) return [];
  const have = await env.DB.prepare(
    "SELECT 1 AS x FROM observations WHERE source = ? LIMIT 1",
  )
    .bind(source)
    .first();
  if (have) return [];
  return list.map(([indicator, period, value, code, url]) => [
    indicator,
    source,
    "ZWE",
    period,
    Number(period.slice(0, 4)),
    value,
    0,
    code,
    url,
    SOURCE_COPIES.retrieved_at,
  ]);
}

// Figures read from publishers' own web pages: ZERA's fuel prices, Lake Kariba's level and TIMB's
// tobacco sales. Each page is read on its own, so one failing doesn't stop the others. Values are
// stored by the date the publisher gives, so reading the same page twice changes nothing.
export function loadPages(env) {
  return track(env, "pages", async () => {
    await loadCatalog(env);
    const now = new Date().toISOString();
    const rows = [];
    const failed = [];
    const fromCopy = [];
    const obs = (indicator, source, date, value, code, url) =>
      value == null || Number.isNaN(value)
        ? null
        : [
            indicator,
            source,
            "ZWE",
            date,
            Number(date.slice(0, 4)),
            value,
            0,
            code,
            url,
            now,
          ];
    const jobs = [
      [
        "zera",
        "https://www.zera.co.zw/",
        (html, url) => {
          const f = parseZeraFuel(html);
          const by = Object.fromEntries(f.items.map((i) => [i.id, i]));
          return [
            obs(
              "fuel_petrol_usd",
              "zera",
              f.asOf,
              by.petrol && by.petrol.usd,
              "petrol",
              url,
            ),
            obs(
              "fuel_diesel_usd",
              "zera",
              f.asOf,
              by.diesel && by.diesel.usd,
              "diesel",
              url,
            ),
            obs(
              "fuel_lpg_usd",
              "zera",
              f.asOf,
              by.lpg && by.lpg.usd,
              "lpg",
              url,
            ),
            obs(
              "fuel_petrol_zwg",
              "zera",
              f.asOf,
              by.petrol && by.petrol.zwg,
              "petrol",
              url,
            ),
            obs(
              "fuel_diesel_zwg",
              "zera",
              f.asOf,
              by.diesel && by.diesel.zwg,
              "diesel",
              url,
            ),
          ];
        },
      ],
      [
        "zra",
        "https://www.zambezira.org/hydrology/lake-levels",
        (html, url) =>
          parseKaribaLevels(html).flatMap((r) => [
            obs("kariba_level", "zra", r.date, r.level_m, "kariba", url),
            obs("kariba_storage", "zra", r.date, r.storage_pct, "kariba", url),
          ]),
      ],
      [
        "timb",
        "https://www.timb.co.zw/",
        (html, url) => {
          const t = parseTimbTicker(html);
          return [
            obs("tobacco_sold", "timb", t.date, t.ytd_kg, "ticker", url),
            obs(
              "tobacco_price",
              "timb",
              t.date,
              t.avg_price_usd_per_kg,
              "ticker",
              url,
            ),
          ];
        },
      ],
    ];
    for (const [id, url, parse] of jobs) {
      try {
        const r = await fetch(url, {
          headers: { ...UA, accept: "text/html" },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        rows.push(...parse(await r.text(), url).filter(Boolean));
      } catch (err) {
        failed.push(`${id}: ${String((err && err.message) || err)}`);
        const copy = await copyRows(env, id);
        if (copy.length) {
          rows.push(...copy);
          fromCopy.push(id);
        }
      }
    }
    if (!rows.length) throw new Error(failed.join("; ") || "No figures found");
    await insertMany(env, OBS_SQL, 10, rows, OBS_UPSERT);
    const detail = {
      ...(failed.length ? { failed } : {}),
      ...(fromCopy.length
        ? { from_copy: fromCopy, copy_read_at: SOURCE_COPIES.retrieved_at }
        : {}),
    };
    return {
      rows: rows.length,
      detail: Object.keys(detail).length ? detail : null,
    };
  });
}

// Monthly tables published as spreadsheets: ZIMSTAT's poverty datum lines and the Reserve Bank's
// lending rates, deposit rates and money supply. Each listing page is read for its newest file;
// each file is read on its own, so one failing doesn't stop the others. Values are stored by the
// month they describe, so reading the same file twice changes nothing.
const STATS_SERIES = {
  lending_individual_max_zwg: "lending_individual_max",
  lending_individual_min_zwg: "lending_individual_min",
  lending_corporate_max_zwg: "lending_corporate_max",
  lending_corporate_min_zwg: "lending_corporate_min",
  deposit_savings_max_zwg: "deposit_savings_max",
  deposit_savings_min_zwg: "deposit_savings_min",
  deposit_3m_max_zwg: "deposit_3m_max",
  deposit_3m_min_zwg: "deposit_3m_min",
  m3: "money_m3",
  m3_yoy_pct: "money_m3_yoy",
  reserve_money: "money_reserve",
};
export function loadStats(env) {
  return track(env, "stats", async () => {
    await loadCatalog(env);
    const now = new Date().toISOString();
    const rows = [];
    const failed = [];
    const fromCopy = [];
    const latest = {};
    const visible = (_name, _i, state) => state === "visible";
    const getBytes = async (url) => {
      const r = await fetch(url, { headers: { ...UA, accept: "*/*" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    };
    const obs = (indicator, source, period, value, code, url) => [
      indicator,
      source,
      "ZWE",
      period,
      Number(period.slice(0, 4)),
      value,
      0,
      code,
      url,
      now,
    ];
    const keep = (id, period) => {
      if (!latest[id] || period > latest[id]) latest[id] = period;
    };

    // ZIMSTAT: national lines only for now; the file also has the ten provinces.
    try {
      const page = "https://www.zimstat.co.zw/poverty-datum-line/";
      const url = findPdlLinks(await getText(page))[0];
      if (!url) throw new Error("no spreadsheet linked");
      for (const r of parsePdl(await readXlsx(await getBytes(url))))
        if (r.area === "National") {
          rows.push(
            obs(`pdl_${r.line}`, "zimstat-pdl", r.period, r.value, r.line, url),
          );
          keep(`pdl_${r.line}`, r.period);
        }
    } catch (err) {
      failed.push(`zimstat: ${String((err && err.message) || err)}`);
      const copy = await copyRows(env, "zimstat-pdl");
      if (copy.length) {
        rows.push(...copy);
        fromCopy.push("zimstat-pdl");
        for (const r of copy) keep(r[0], r[3]);
      }
    }

    // RBZ: the ZiG-era rates and the money supply. The rate rows from before April 2024 mix US
    // dollar and ZWL years, so they aren't loaded.
    const pages = [
      "https://www.rbz.co.zw/index.php/research/markets/interest-rates",
      "https://www.rbz.co.zw/index.php/research/markets/monetary-financial-statistics",
    ];
    const files = {};
    for (const page of pages) {
      try {
        for (const f of findRbzLinks(await getText(page)))
          if (!files[f.kind]) files[f.kind] = f.url;
      } catch (err) {
        failed.push(
          `rbz ${new URL(page).pathname}: ${String((err && err.message) || err)}`,
        );
      }
    }
    const parsers = {
      lending: parseLending,
      deposit: parseDeposit,
      money: parseMoney,
    };
    for (const [kind, parse] of Object.entries(parsers)) {
      const url = files[kind];
      if (!url) {
        failed.push(`rbz ${kind}: no spreadsheet linked`);
        continue;
      }
      try {
        const wb = await readXlsx(await getBytes(url), { sheets: visible });
        for (const r of parse(wb)) {
          const id = STATS_SERIES[r.series];
          if (!id) continue;
          rows.push(obs(id, "rbz-stats", r.period, r.value, r.series, url));
          keep(id, r.period);
        }
      } catch (err) {
        failed.push(`rbz ${kind}: ${String((err && err.message) || err)}`);
      }
    }
    if (!rows.some((r) => r[1] === "rbz-stats")) {
      const copy = await copyRows(env, "rbz-stats");
      if (copy.length) {
        rows.push(...copy);
        fromCopy.push("rbz-stats");
        for (const r of copy) keep(r[0], r[3]);
      }
    }

    if (!rows.length) throw new Error(failed.join("; ") || "No figures found");
    await insertMany(env, OBS_SQL, 10, rows, OBS_UPSERT);
    return {
      rows: rows.length,
      detail: {
        latest,
        ...(failed.length ? { failed } : {}),
        ...(fromCopy.length
          ? { from_copy: fromCopy, copy_read_at: SOURCE_COPIES.retrieved_at }
          : {}),
      },
    };
  });
}

// One snapshot a day of ExchangeRate-API's rates, for the private side only: its terms don't allow
// re-serving its rates through a public API.
export function loadRates(env) {
  return track(env, "rates", async () => {
    const d = await getJson("https://open.er-api.com/v6/latest/USD");
    if (d.result !== "success") throw new Error("Rate source returned no data");
    const updated = new Date(d.time_last_update_unix * 1000);
    const day = updated.toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const rows = CURRENCIES.filter((c) => typeof d.rates[c] === "number").map(
      (c) => [
        day,
        c,
        d.rates[c],
        null,
        null,
        "er-api",
        "https://open.er-api.com/v6/latest/USD",
        updated.toISOString(),
        now,
      ],
    );
    await insertMany(env, FX_SQL, 9, rows, FX_UPSERT);
    return { rows: rows.length, detail: { date: day } };
  });
}

const FX_SQL =
  "INSERT INTO fx_rates (date, currency, per_usd, bid, ask, source, source_url, source_updated_at, retrieved_at)";
const FX_UPSERT =
  "ON CONFLICT (date, currency, source) DO UPDATE SET per_usd = excluded.per_usd, bid = excluded.bid, ask = excluded.ask, source_url = excluded.source_url, source_updated_at = excluded.source_updated_at, retrieved_at = excluded.retrieved_at";

/* ── Reserve Bank of Zimbabwe: the official rate ─────────────────────
   The Reserve Bank publishes one PDF per working day at a predictable address. pdfText reads its
   text, and the USD row gives the ZiG interbank bid, ask and mid rates. Each run fetches
   the last week's missing days, then works backwards through the archive to the ZiG's launch on
   5 April 2024, a few days at a time, so the history fills in over a few days without hammering
   the Reserve Bank's site. Days with no file (weekends, holidays) are remembered and skipped. */
const ZIG_START = "2024-04-08";
const RBZ_DAYS_PER_RUN = 8;
const MONTH_UP = MONTHS_FULL().map((m) => m.toUpperCase());
function MONTHS_FULL() {
  return [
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
}
export function rbzUrls(date) {
  const [y, m, d] = date.split("-").map(Number);
  const base = `https://www.rbz.co.zw/documents/Exchange_Rates/${y}/${MONTHS_FULL()[m - 1]}/RATES_`;
  const tail = `_${MONTH_UP[m - 1]}_${y}`;
  const urls = [`${base}${d}${tail}.pdf`, `${base}${d}${tail}_1.pdf`];
  if (d < 10) urls.push(`${base}0${d}${tail}.pdf`);
  return urls;
}

const NUM = "([\\d,]+(?:\\.\\d+)?)";
const SEP = "\\.?\\s+";
const num = (x) => Number(String(x).replace(/,/g, ""));
// Reads the rates out of the file's text. Rows look like
// "USD 1 1 1.0000 25.9637 27.2951 26.6294" (bid, ask, mid per US$; then bid, ask, mid in ZWG)
// and "GBP * 1.3218 1.3221 1.32195 34.3188 36.0868 35.2028", in US dollars per pound.
export function parseRbz(text) {
  const t = " " + String(text).replace(/\|/g, " ").replace(/\s+/g, " ") + " ";
  const six = Array(6).fill(NUM).join(SEP);
  const usd = new RegExp(
    `\\bUSD${SEP}1${SEP}1${SEP}1(?:\\.0+)?${SEP}${NUM}${SEP}${NUM}${SEP}${NUM}`,
  ).exec(t);
  if (!usd) return null;
  const [bid, ask, mid] = usd.slice(1, 4).map(num);
  if (!(mid > 0 && bid <= mid && mid <= ask)) return null;
  const rows = [{ currency: "ZWG", per_usd: mid, bid, ask }];
  for (const code of CURRENCIES) {
    if (code === "ZWG") continue;
    const m = new RegExp(
      `\\b${code}(?:/[A-Z]{3})?(${SEP}\\*)?${SEP}${six}`,
    ).exec(t);
    if (!m) continue;
    const [cb, ca, cm, , , zm] = m.slice(2, 8).map(num);
    if (!(cm > 0 && zm > 0)) continue;
    // The * mark isn't applied consistently (BWP is quoted in US dollars per pula without it), so
    // the quote's direction is read from the ZWG columns: ZWG per unit means US dollars per unit.
    const usdPerUnit =
      Math.abs(Math.log((cm * mid) / zm)) < Math.abs(Math.log(cm / mid / zm));
    rows.push(
      usdPerUnit
        ? { currency: code, per_usd: 1 / cm, bid: 1 / ca, ask: 1 / cb }
        : { currency: code, per_usd: cm, bid: cb, ask: ca },
    );
  }
  return rows;
}

// The Reserve Bank's files are Excel exports: each table cell is a text block (BT ... ET) whose
// characters sit in literal strings, e.g. [(2)-10(5)-10(.)6(7)] TJ for "25.7". Joining every
// block's strings, in order, gives "USD 1 1 1.0000 25.7918 27.1144 26.4531 ZAR ...".
async function inflate(bytes) {
  const ds = new DecompressionStream("deflate");
  const w = ds.writable.getWriter();
  w.write(bytes).catch(() => {});
  w.close().catch(() => {});
  const chunks = [];
  const rd = ds.readable.getReader();
  try {
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      chunks.push(value);
    }
  } catch {
    // Trailing bytes after the compressed data end the stream with an error; what came before is kept.
  }
  return new TextDecoder("latin1").decode(await new Blob(chunks).arrayBuffer());
}
export function textFromContent(content) {
  const cells = [];
  for (const bt of content.matchAll(/BT([\s\S]*?)ET/g)) {
    let t = "";
    for (const m of bt[1].matchAll(/\((?:\\.|[^\\)])*\)/g))
      t += m[0].slice(1, -1).replace(/\\([\\()])/g, "$1");
    t = t.trim();
    if (t) cells.push(t);
  }
  return cells.join(" ");
}
export async function pdfText(buf) {
  const raw = new TextDecoder("latin1").decode(buf);
  const out = [];
  // Page content streams carry only a filter and a length; fonts, images and object streams carry more keys.
  for (const m of raw.matchAll(
    /<<\s*\/Filter\s*\/FlateDecode\s*\/Length (\d+)\s*>>\s*stream\r?\n/g,
  )) {
    const start = m.index + m[0].length;
    const content = await inflate(buf.slice(start, start + Number(m[1])));
    if (content.includes("BT")) out.push(textFromContent(content));
  }
  return out.join(" ");
}

async function rbzDay(env, date) {
  for (const url of rbzUrls(date)) {
    let r;
    for (let attempt = 0; attempt < 2; attempt++) {
      r = await fetch(url, {
        headers: { "user-agent": UA["user-agent"], accept: "application/pdf" },
      });
      if (r.status < 500) break;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (r.status === 404) continue;
    if (!r.ok) throw new Error(`HTTP ${r.status} from www.rbz.co.zw`);
    if (!(r.headers.get("content-type") || "").includes("pdf")) continue;
    const rows = parseRbz(await pdfText(new Uint8Array(await r.arrayBuffer())));
    if (!rows) throw new Error(`Couldn't read the rates in ${url}`);
    return { url, rows };
  }
  return null;
}

const harareToday = () =>
  new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
function weekdaysBetween(from, to) {
  const out = [];
  for (
    let d = new Date(to + "T00:00:00Z");
    d >= new Date(from + "T00:00:00Z");
    d = new Date(d - 86400e3)
  ) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out; // newest first
}

export function loadRbz(env) {
  return track(env, "rbz", async () => {
    const today = harareToday();
    const have = new Set(
      (
        await env.DB.prepare(
          "SELECT DISTINCT date FROM fx_rates WHERE source = 'rbz'",
        ).all()
      ).results.map((r) => r.date),
    );
    const none = new Set(
      (await env.DB.prepare("SELECT date FROM rbz_missing").all()).results.map(
        (r) => r.date,
      ),
    );
    const todo = weekdaysBetween(ZIG_START, today)
      .filter((d) => !have.has(d) && !none.has(d))
      .slice(0, RBZ_DAYS_PER_RUN);
    const now = new Date().toISOString();
    const recent = new Date(Date.now() - 4 * 86400e3)
      .toISOString()
      .slice(0, 10);
    let rows = 0;
    const got = [],
      missing = [],
      failed = [];
    for (const date of todo) {
      try {
        const res = await rbzDay(env, date);
        if (!res) {
          // A file can still appear for the last few days, so only older gaps are remembered.
          if (date < recent)
            await env.DB.prepare(
              "INSERT OR REPLACE INTO rbz_missing (date, checked_at) VALUES (?, ?)",
            )
              .bind(date, now)
              .run();
          missing.push(date);
          continue;
        }
        const r = res.rows.map((x) => [
          date,
          x.currency,
          x.per_usd,
          x.bid,
          x.ask,
          "rbz",
          res.url,
          date,
          now,
        ]);
        rows += await insertMany(env, FX_SQL, 9, r, FX_UPSERT);
        got.push(date);
      } catch (err) {
        failed.push(`${date}: ${String((err && err.message) || err)}`);
      }
    }
    if (failed.length && !got.length && !missing.length)
      throw new Error(failed.join("; "));
    return { rows, detail: { got, missing, failed } };
  });
}

/* ── mukoko weather: the day's forecast in each provincial capital ─── */
export function loadWeatherDaily(env) {
  return track(env, "weather", async () => {
    if (!env.WEATHER) throw new Error("No mukoko weather binding");
    const now = new Date().toISOString();
    const date = harareToday();
    const rows = [];
    for (const c of CAPITALS) {
      const r = await env.WEATHER.fetch(
        new Request(
          `https://weather-api.mukoko.com/v1/weather?lat=${c.lat}&lon=${c.lon}`,
          { headers: { accept: "application/json" } },
        ),
      );
      if (!r.ok) continue;
      const w = await r.json();
      const d = w.daily || {};
      const first = (a) => (Array.isArray(a) ? (a[0] ?? null) : null);
      rows.push([
        date,
        c.city,
        c.province,
        c.lat,
        c.lon,
        first(d.temperature_2m_max),
        first(d.temperature_2m_min),
        first(d.precipitation_probability_max),
        first(d.weather_code),
        r.headers.get("x-weather-provider"),
        "mukoko-weather",
        now,
      ]);
    }
    if (!rows.length) throw new Error("mukoko weather answered for no capital");
    await insertMany(
      env,
      "INSERT INTO weather_daily (date, city, province, lat, lon, temp_max, temp_min, rain_chance, weather_code, provider, source, retrieved_at)",
      12,
      rows,
      "ON CONFLICT (date, city) DO UPDATE SET temp_max = excluded.temp_max, temp_min = excluded.temp_min, rain_chance = excluded.rain_chance, weather_code = excluded.weather_code, provider = excluded.provider, retrieved_at = excluded.retrieved_at",
    );
    return { rows: rows.length, detail: { date } };
  });
}

// ZIMSTAT has no API. Read its own listing pages and record the newest release they link to,
// so the dashboard can say when figures here are behind.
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
export function checkReleases(env) {
  return track(env, "releases", async () => {
    const now = new Date().toISOString();
    const out = [];
    const cpi = RELEASES_SHOWN.cpi,
      tour = RELEASES_SHOWN.tourism;
    try {
      const html = await getText("https://zimstat.co.zw/consumer-price-index/");
      let best = null;
      for (const m of html.matchAll(
        /https?:\/\/[^"'\s>]*CPI_ZWG_(\d{2})_(\d{4})\.pdf/g,
      )) {
        const key = Number(m[2]) * 100 + Number(m[1]);
        if (!best || key > best.key)
          best = {
            key,
            url: m[0],
            label: `${MONTHS[Number(m[1]) - 1]} ${m[2]}`,
          };
      }
      out.push([
        "zimstat-cpi",
        "ZIMSTAT",
        "Consumer price index",
        cpi.label,
        best && best.label,
        best && best.url,
        best && best.key > cpi.key ? 1 : 0,
        best ? 1 : 0,
        now,
      ]);
    } catch {
      out.push([
        "zimstat-cpi",
        "ZIMSTAT",
        "Consumer price index",
        cpi.label,
        null,
        null,
        0,
        0,
        now,
      ]);
    }
    try {
      const html = await getText("https://zimstat.co.zw/industrial/tourism/");
      let best = null;
      for (const m of html.matchAll(
        /https?:\/\/[^"'\s>]*\/tourism\/(\d{4})\/Q([1-4])\/[^"'\s>]*\.pdf/g,
      )) {
        const key = Number(m[1]) * 10 + Number(m[2]);
        if (!best || key > best.key)
          best = { key, url: m[0], label: `Q${m[2]} ${m[1]}` };
      }
      out.push([
        "zimstat-tourism",
        "ZIMSTAT",
        "Tourist arrivals",
        tour.label,
        best && best.label,
        best && best.url,
        best && best.key > tour.key ? 1 : 0,
        best ? 1 : 0,
        now,
      ]);
    } catch {
      out.push([
        "zimstat-tourism",
        "ZIMSTAT",
        "Tourist arrivals",
        tour.label,
        null,
        null,
        0,
        0,
        now,
      ]);
    }
    await insertMany(
      env,
      "INSERT INTO releases (id, publisher, title, shown, latest, url, newer, ok, checked_at)",
      9,
      out,
      "ON CONFLICT (id) DO UPDATE SET shown = excluded.shown, latest = excluded.latest, url = excluded.url, newer = excluded.newer, ok = excluded.ok, checked_at = excluded.checked_at",
    );
    return { rows: out.length, detail: null };
  });
}

// Nightly bulk files in R2: every table as CSV and JSON Lines, plus a manifest that names each
// file's sources and their licences. Written to exports/latest/ and to a dated folder.
const csvCell = (v) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
function toCsv(rows) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return (
    [
      cols.join(","),
      ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(",")),
    ].join("\n") + "\n"
  );
}
// The flag in force for a row: its series' override if there is one, else its source's.
export const FLAG = (series, alias) =>
  `COALESCE((SELECT t.allow_training FROM training_overrides t WHERE t.series = ${series} AND t.source = ${alias}.source), s.allow_training)`;
export const TABLE_SQL = {
  observations: `SELECT o.*, s.licence, s.licence_url, s.attribution, ${FLAG("o.indicator", "o")} AS allow_training FROM observations o JOIN sources s ON s.id = o.source`,
  fx_rates: `SELECT f.*, s.licence, s.licence_url, s.attribution, ${FLAG("'fx_rates'", "f")} AS allow_training FROM fx_rates f JOIN sources s ON s.id = f.source`,
  weather_daily: `SELECT w.*, s.licence, s.licence_url, s.attribution, ${FLAG("'weather_daily'", "w")} AS allow_training FROM weather_daily w JOIN sources s ON s.id = w.source`,
  trade_partners: `SELECT t.*, s.licence, s.licence_url, s.attribution, ${FLAG("'trade_partners'", "t")} AS allow_training FROM trade_partners t JOIN sources s ON s.id = t.source`,
};
export const TABLE_ORDER = {
  loads: "id",
  observations: "indicator, source, country, period",
  fx_rates: "date, currency, source",
  weather_daily: "date, city",
  trade_partners: "partner, year, flow",
};

// Two sets each night, both read the training switch as it stands at that moment:
//   exports/{day}/ and exports/latest/            every row, each with its allow_training flag
//   exports/{day}/training/ and exports/latest/training/   only rows whose flag is on
export function exportAll(env) {
  return track(env, "export", async () => {
    if (!env.EXPORTS) throw new Error("No R2 bucket bound");
    const day = new Date().toISOString().slice(0, 10);
    const files = [];
    const put = async (path, body, type) => {
      for (const prefix of [`exports/${day}/`, "exports/latest/"])
        await env.EXPORTS.put(prefix + path, body, {
          httpMetadata: { contentType: type },
        });
    };
    const write = async (path, results) => {
      const srcIds = [...new Set(results.map((r) => r.source).filter(Boolean))];
      for (const [ext, body, type] of [
        ["csv", toCsv(results), "text/csv; charset=utf-8"],
        [
          "jsonl",
          results.map((r) => JSON.stringify(r)).join("\n") +
            (results.length ? "\n" : ""),
          "application/x-ndjson",
        ],
      ]) {
        await put(`${path}.${ext}`, body, type);
        files.push({
          file: `${path}.${ext}`,
          rows: results.length,
          bytes: new TextEncoder().encode(body).length,
          sources: srcIds,
        });
      }
    };
    for (const [name, sql] of Object.entries(TABLE_SQL)) {
      const { results } = await env.DB.prepare(
        `${sql} ORDER BY ${TABLE_ORDER[name]}`,
      ).all();
      await write(name, results);
      await write(
        `training/${name}`,
        results.filter((r) => r.allow_training === 1),
      );
    }
    for (const [name, sql] of [
      ["indicators", "SELECT * FROM indicators ORDER BY id"],
      ["sources", "SELECT * FROM sources ORDER BY id"],
      ["events", "SELECT * FROM events ORDER BY year"],
    ]) {
      await write(name, (await env.DB.prepare(sql).all()).results);
    }
    const { results: srcs } = await env.DB.prepare(
      "SELECT id, name, publisher, licence, licence_url, attribution, public, allow_training, last_reviewed, training_note FROM sources ORDER BY id",
    ).all();
    const { results: overrides } = await env.DB.prepare(
      "SELECT * FROM training_overrides ORDER BY source, series",
    ).all();
    const manifest = {
      generated_at: new Date().toISOString(),
      day,
      note:
        "Every row carries its source, the page it came from, its licence, when it was retrieved and allow_training, " +
        "read from the database when this export ran. Files under training/ hold only rows with allow_training = 1. " +
        "Check each source's licence and attribution before any reuse.",
      files,
      sources: srcs.map((r) => ({
        ...r,
        public: !!r.public,
        allow_training: !!r.allow_training,
      })),
      training_overrides: overrides.map((r) => ({
        ...r,
        allow_training: !!r.allow_training,
      })),
    };
    await put(
      "manifest.json",
      JSON.stringify(manifest, null, 2),
      "application/json",
    );
    return {
      rows: files.reduce((a, f) => a + f.rows, 0),
      detail: { day, files: files.length },
    };
  });
}

// Documents read by the ingestion pipeline on Fly (mukoko-dev/mukoko-ingestion-pipeline, job
// zimbabwe_data) for the publishers that refuse Cloudflare's network: TIMB's home page (its
// certificate chain is incomplete) and the IMF's trade files (api.imf.org turns Workers away).
// Fly only fetches; the document is parsed here with the same code as the Worker's own loads,
// so source, licence and the time it was read are set in one place. Each source writes a
// `loads` row of its own, named fly:<source>.
export const PUSHED_SOURCES = ["timb", "imf-imts-export", "imf-imts-import"];
const MAX_PUSH_AGE_MS = 2 * 24 * 60 * 60 * 1000;

export function ingestPushed(env, source, body, fetchedAt) {
  return track(env, `fly:${source}`, async () => {
    await loadCatalog(env);
    // The time Fly read the page, when it is a sane one; otherwise the time it arrived.
    const t = Date.parse(fetchedAt || "");
    const now =
      Number.isFinite(t) &&
      t <= Date.now() + 5 * 60 * 1000 &&
      Date.now() - t < MAX_PUSH_AGE_MS
        ? new Date(t).toISOString()
        : new Date().toISOString();
    if (source === "timb") {
      const url = "https://www.timb.co.zw/";
      const tk = parseTimbTicker(body);
      const row = (indicator, value) =>
        value == null || Number.isNaN(value)
          ? null
          : [
              indicator,
              "timb",
              "ZWE",
              tk.date,
              Number(tk.date.slice(0, 4)),
              value,
              0,
              "ticker",
              url,
              now,
            ];
      const rows = [
        row("tobacco_sold", tk.ytd_kg),
        row("tobacco_price", tk.avg_price_usd_per_kg),
      ].filter(Boolean);
      if (!rows.length) throw new Error("No figures found on TIMB's page");
      await insertMany(env, OBS_SQL, 10, rows, OBS_UPSERT);
      return { rows: rows.length, detail: { date: tk.date, read_at: now } };
    }
    const flow = { "imf-imts-export": "export", "imf-imts-import": "import" }[
      source
    ];
    if (!flow) throw new Error(`Unknown source ${source}`);
    await env.DB.batch(TRADE_DDL.map((sql) => env.DB.prepare(sql)));
    const rows = await imtsRows(flow, now, async () => body);
    if (!rows.length) throw new Error("The IMF file held no trade figures");
    await insertMany(env, TRADE_SQL, 10, rows, TRADE_UPSERT);
    return {
      rows: rows.length,
      detail: {
        latest: rows.reduce((a, x) => Math.max(a, x[0]), 0),
        read_at: now,
      },
    };
  });
}
