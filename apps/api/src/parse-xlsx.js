// Parsers for ZIMSTAT poverty datum lines and RBZ monthly statistics.
// Plain ES module, no dependencies. Works on the output of readXlsx() from ./xlsx.js.

import { excelDate } from "./xlsx.js";

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

function monthIndex(label) {
  const m = /^[*\s]*([A-Za-z]{3})/.exec(label || "");
  if (!m) return -1;
  return MONTHS.indexOf(m[1].toLowerCase());
}
const pad2 = (n) => String(n).padStart(2, "0");
const ym = (y, m) => `${y}-${pad2(m + 1)}`; // m is 0-based
const isYear = (s) => /^\s*(19|20)\d{2}\s*$/.test(s || "");
const norm = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();

function num(s) {
  if (s == null) return null;
  const t = String(s).replace(/[,\s]/g, "");
  if (t === "" || t === "-" || !/^-?\d*\.?\d+(e[-+]?\d+)?$/i.test(t))
    return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
const round = (n, dp) => Math.round(n * 10 ** dp) / 10 ** dp;

function hrefs(html) {
  const out = [];
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi))
    out.push(m[1].replace(/&amp;/g, "&"));
  return out;
}

// ======================= ZIMSTAT poverty datum lines =======================

const ZIMSTAT_BASE = "https://www.zimstat.co.zw/";

// -> absolute .xlsx URLs, newest first (by year/month taken from the file name/path).
export function findPdlLinks(html) {
  const seen = new Map();
  for (const h of hrefs(html)) {
    if (!/\.xlsx(\?|#|$)/i.test(h) || !/pdl|poverty/i.test(h)) continue;
    let url;
    try {
      url = new URL(h, ZIMSTAT_BASE).href;
    } catch {
      continue;
    }
    const file = decodeURIComponent(url.split("/").pop()).replace(
      /\.xlsx.*$/i,
      "",
    );
    const yearM = /(20\d{2})/.exec(file) || /\/(20\d{2})\//.exec(url);
    let month = -1;
    const numM = /(?:^|[^0-9])(\d{1,2})[ _-]+20\d{2}/.exec(file);
    if (numM) month = parseInt(numM[1], 10) - 1;
    else {
      const nameM =
        /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i.exec(file);
      if (nameM) month = MONTHS.indexOf(nameM[1].toLowerCase());
    }
    const key = yearM
      ? parseInt(yearM[1], 10) * 12 + (month >= 0 && month < 12 ? month : 0)
      : -1;
    if (!seen.has(url)) seen.set(url, key);
  }
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u);
}

const PROVINCES = {
  bulawayo: "Bulawayo",
  manicaland: "Manicaland",
  harare: "Harare",
  midlands: "Midlands",
  masvingo: "Masvingo",
  "mash central": "Mashonaland Central",
  "mashonaland central": "Mashonaland Central",
  "mash east": "Mashonaland East",
  "mashonaland east": "Mashonaland East",
  "mash west": "Mashonaland West",
  "mashonaland west": "Mashonaland West",
  "mat north": "Matabeleland North",
  "matabeleland north": "Matabeleland North",
  "mat south": "Matabeleland South",
  "matabeleland south": "Matabeleland South",
  zimbabwe: "National",
  national: "National",
  total: "National",
};

// -> [{ period: "YYYY-MM", area, line: "fpl"|"tcpl", value }] (ZWG per person per month)
export function parsePdl(workbook) {
  const out = [];
  for (const sheet of workbook.sheets) {
    let line = null,
      cols = null,
      year = null;
    for (const row of sheet.rows) {
      const first = norm(row.find((c) => c && c.trim()) || "");
      if (/food\s+poverty/.test(first) || /^fpl\b/.test(first)) {
        line = "fpl";
        cols = null;
        year = null;
        continue;
      }
      if (/total\s+consumption/.test(first) || /^tcpl\b/.test(first)) {
        line = "tcpl";
        cols = null;
        year = null;
        continue;
      }
      // header row: province names
      const areaCols = [];
      row.forEach((c, j) => {
        const a = PROVINCES[norm(c)];
        if (a) areaCols.push([j, a]);
      });
      if (areaCols.length >= 3 && areaCols.some(([, a]) => a === "National")) {
        cols = areaCols;
        continue;
      }
      if (!line || !cols) continue;
      if (isYear(row[0])) {
        year = parseInt(row[0], 10);
        continue;
      }
      const mi = monthIndex(row[0]);
      if (mi < 0 || year == null) continue;
      for (const [j, area] of cols) {
        const v = num(row[j]);
        if (v != null)
          out.push({ period: ym(year, mi), area, line, value: round(v, 2) });
      }
    }
  }
  if (!out.length)
    throw new Error(
      "PDL: expected 'Food Poverty' / 'Total Consumption Poverty Line' blocks with province header and year/month rows",
    );
  for (const l of ["fpl", "tcpl"]) {
    if (!out.some((r) => r.line === l && r.area === "National"))
      throw new Error(`PDL: no national ${l} values found`);
  }
  return out.sort(
    (a, b) =>
      a.period.localeCompare(b.period) ||
      a.line.localeCompare(b.line) ||
      a.area.localeCompare(b.area),
  );
}

// ============================ RBZ statistics ===============================

const RBZ_BASE = "https://www.rbz.co.zw/";
const MONTH_NAMES = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

// -> [{ kind: "lending"|"deposit"|"money", url }] newest first (by the /YYYY/Month/ upload folder).
export function findRbzLinks(html) {
  const seen = new Map();
  for (const h of hrefs(html)) {
    if (!/\.xlsx?(\?|#|$)/i.test(h)) continue;
    let url;
    try {
      url = new URL(h, RBZ_BASE).href;
    } catch {
      continue;
    }
    const file = decodeURIComponent(url.split("/").pop());
    let kind = null;
    if (/lending/i.test(file)) kind = "lending";
    else if (/deposit[s]?[-_ ]*rate/i.test(file)) kind = "deposit";
    else if (/monetary[-_ ]*aggregate/i.test(file)) kind = "money";
    if (!kind) continue;
    const m = /\/(20\d{2})\/([A-Za-z]+)\//.exec(url);
    let key = -1;
    if (m) {
      const mi = MONTH_NAMES.indexOf(m[2].toLowerCase());
      key = parseInt(m[1], 10) * 12 + (mi >= 0 ? mi : 0);
    }
    if (!seen.has(url)) seen.set(url, { kind, url, key });
  }
  return [...seen.values()]
    .sort((a, b) => b.key - a.key)
    .map(({ kind, url }) => ({ kind, url }));
}

// Pick the published table: a visible sheet whose cells mention `titleRe`.
function findSheet(workbook, titleRe, nameRe) {
  const has = (s) =>
    s.rows.slice(0, 15).some((r) => r.some((c) => titleRe.test(c)));
  return (
    workbook.sheets.find((s) => s.state === "visible" && has(s)) ||
    workbook.sheets.find(
      (s) => nameRe && nameRe.test(s.name.trim()) && has(s),
    ) ||
    workbook.sheets.find(has)
  );
}

// Shared reader for RBZ rate tables (T8.1 lending, T8.2 deposits):
// a group-label row (e.g. "Individuals"/"Corporates" or "SAVINGS"/"3 MONTHS") above a
// "Minimum"/"Maximum" row, then year rows and month rows ("*Apr" = ZiG rates).
function parseRateTable(sheet, prefix, groupIds, what) {
  const rows = sheet.rows;
  const hdr = rows.findIndex(
    (r) => r.filter((c) => /^\s*(minimum|maximum)\s*$/i.test(c)).length >= 2,
  );
  if (hdr < 1) throw new Error(`RBZ ${what}: no Minimum/Maximum header row`);
  const specs = [];
  let group = null;
  rows[hdr].forEach((c, j) => {
    const mm = /^\s*(min|max)/i.exec(c);
    if (!mm) return;
    // nearest non-empty group label at or left of j, in the rows just above the header
    let label = null;
    for (let up = hdr - 1; up >= Math.max(0, hdr - 3) && !label; up--) {
      for (let k = j; k >= 0; k--) {
        const t = norm(rows[up][k]);
        if (t && !/^end of$|^period$/.test(t)) {
          label = t;
          break;
        }
      }
    }
    group = groupIds.find(([re]) => re.test(label || ""));
    if (!group) throw new Error(`RBZ ${what}: unknown column group "${label}"`);
    specs.push({ j, id: `${prefix}_${group[1]}_${mm[1].toLowerCase()}` });
  });
  // label column = the column holding year/month labels
  let labelCol = -1;
  for (let i = hdr + 1; i < rows.length && labelCol < 0; i++) {
    const j = rows[i].findIndex((c) => isYear(c));
    if (j >= 0) labelCol = j;
  }
  if (labelCol < 0) throw new Error(`RBZ ${what}: no year rows`);
  const out = [];
  let year = null;
  for (let i = hdr + 1; i < rows.length; i++) {
    const lab = rows[i][labelCol] || "";
    if (isYear(lab)) {
      year = parseInt(lab, 10);
      continue;
    }
    const mi = monthIndex(lab);
    if (mi < 0 || year == null || !/^[*\s]*[A-Za-z]{3,9}\.?\s*$/.test(lab))
      continue;
    const zwg = lab.trim().startsWith("*");
    for (const s of specs) {
      const v = num(rows[i][s.j]);
      if (v == null) continue;
      out.push({
        period: ym(year, mi),
        series: `${s.id}_${zwg ? "zwg" : "legacy"}`,
        value: round(v, 4),
        unit: "% p.a.",
      });
    }
  }
  if (!out.length) throw new Error(`RBZ ${what}: no data rows`);
  return dedupe(out);
}

// keep the last value for a repeated (period, series)
function dedupe(rows) {
  const m = new Map();
  for (const r of rows) m.set(r.period + "|" + r.series, r);
  return [...m.values()].sort(
    (a, b) =>
      a.period.localeCompare(b.period) || a.series.localeCompare(b.series),
  );
}

// Table 8.1 commercial banks' weighted lending rates, % p.a.
// Series: lending_{individual|corporate}_{min|max}_{zwg|legacy}
//   _zwg    = rows marked "*" (ZiG/ZWG rates, from April 2024)
//   _legacy = unmarked rows before that (USD-era 2012-Feb 2019, then ZWL)
export function parseLending(workbook) {
  const sheet = findSheet(workbook, /lending\s+rates/i, /^T?8\.1$/i);
  if (!sheet)
    throw new Error("RBZ lending: no sheet titled '... LENDING RATES'");
  return parseRateTable(
    sheet,
    "lending",
    [
      [/individual/, "individual"],
      [/corporate/, "corporate"],
    ],
    "lending",
  );
}

// Table 8.2 average commercial banks' deposit rates (range quoted by banks), % p.a.
// Series: deposit_{savings|3m}_{min|max}_{zwg|legacy}
export function parseDeposit(workbook) {
  const sheet = findSheet(workbook, /deposit\s+rates/i, /^T?8\.2$/i);
  if (!sheet)
    throw new Error("RBZ deposit: no sheet titled '... DEPOSIT RATES'");
  return parseRateTable(
    sheet,
    "deposit",
    [
      [/saving/, "savings"],
      [/3\s*month/, "3m"],
      [/6\s*month/, "6m"],
      [/12\s*month|1\s*year/, "12m"],
    ],
    "deposit",
  );
}

// Table 1 money supply. Levels in ZWG thousands (historical values rebased by the RBZ
// at 2498.7242 ZWL per ZWG); % changes as published.
// Series: m1, m2, m3, reserve_money (unit "ZWG thousand"),
//         {m1,m2,m3,reserve_money}_{mom,yoy}_pct (unit "%").
export function parseMoney(workbook) {
  const sheet = findSheet(workbook, /money\s+supply/i, /monetary aggregates/i);
  if (!sheet)
    throw new Error("RBZ money: no sheet titled 'MONEY SUPPLY FIGURES'");
  const rows = sheet.rows;
  const hdr = rows.findIndex(
    (r) =>
      r.some((c) => norm(c) === "m1") &&
      r.some((c) => norm(c) === "m3") &&
      r.some((c) => /period/i.test(c)),
  );
  if (hdr < 1) throw new Error("RBZ money: no PERIOD/M1/M2/M3 header row");
  const h = rows[hdr],
    g = rows[hdr - 1];
  const labelCol = h.findIndex((c) => /period/i.test(c));
  const specs = [];
  const ids = {
    m1: "m1",
    m2: "m2",
    m3: "m3",
    "reserve money": "reserve_money",
  };
  let group = null;
  h.forEach((c, j) => {
    const t = norm(c);
    if (norm(g[j])) group = ids[norm(g[j])] || null;
    if (ids[t] && !specs.some((s) => s.id === ids[t]))
      specs.push({ j, id: ids[t], unit: "ZWG thousand", dp: 3 });
    else if (group && t === "monthly")
      specs.push({ j, id: `${group}_mom_pct`, unit: "%", dp: 4 });
    else if (group && t === "annually")
      specs.push({ j, id: `${group}_yoy_pct`, unit: "%", dp: 4 });
  });
  if (!["m1", "m2", "m3"].every((id) => specs.some((s) => s.id === id)))
    throw new Error("RBZ money: M1/M2/M3 columns not found");
  if (!/zwg/i.test(rows.slice(0, hdr).flat().join(" ")))
    throw new Error("RBZ money: unit line '(ZWG thousands)' not found");

  const out = [];
  let year = null,
    last = null;
  for (let i = hdr + 1; i < rows.length; i++) {
    const lab = (rows[i][labelCol] || "").trim();
    if (isYear(lab)) {
      year = parseInt(lab, 10);
      continue;
    }
    if (/^notes?$/i.test(lab)) break;
    let y, m;
    const serial = num(lab);
    if (serial != null && serial > 20000 && serial < 80000) {
      // some rows carry an Excel date (end-of-year rows before 2013, and a Dec 2013 row)
      const d = excelDate(serial, workbook.date1904);
      y = +d.slice(0, 4);
      m = +d.slice(5, 7) - 1;
      // the source repeats one serial (2010-12 for what is Dec 2012): keep periods increasing
      while (last != null && y * 12 + m <= last) y++;
    } else {
      m = monthIndex(lab);
      if (m < 0 || year == null || !/^[*\s]*[A-Za-z]{3,9}\.?\s*$/.test(lab))
        continue;
      y = year;
    }
    last = y * 12 + m;
    for (const s of specs) {
      const v = num(rows[i][s.j]);
      if (v != null)
        out.push({
          period: ym(y, m),
          series: s.id,
          value: round(v, s.dp),
          unit: s.unit,
        });
    }
  }
  if (!out.length) throw new Error("RBZ money: no data rows");
  return dedupe(out);
}
