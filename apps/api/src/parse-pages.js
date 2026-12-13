// Parsers for figures that their publishers show only on web pages: ZERA fuel prices, the Zambezi
// River Authority's Lake Kariba levels and TIMB's tobacco sales ticker. Each throws when its
// block is missing, so a scheduled load records a failure instead of storing nothing.
// Parsers for Zimbabwe energy / farm indicators scraped from public HTML pages.
// Plain ES module, no dependencies, no DOM: regex and string work only, so it
// runs unchanged in a Cloudflare Worker.
//
//   parseZeraFuel(html)            -> { asOf, items: [{ id, label, unit, usd, zwg }] }
//   parseKaribaLevels(html, opts?) -> [{ date, level_m, storage_pct, last_year_level_m, last_year_storage_pct }]
//   parseTimbTicker(html)          -> { date, day, sold_kg, ytd_kg, avg_price_usd_per_kg, ytd_value_usd }
//
// Every parser throws an Error with a short message when the block it expects
// is missing, so a scheduled job records a failure instead of storing nothing.

// ---------------------------------------------------------------- helpers

const NAMED_ENTITIES = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  ndash: "-",
  mdash: "-",
  minus: "-",
  hellip: "...",
  copy: "(c)",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  dollar: "$",
  percnt: "%",
  colon: ":",
  sol: "/",
  period: ".",
  comma: ",",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  shy: "",
};

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const cp =
        e[1] === "x" || e[1] === "X"
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      try {
        return String.fromCodePoint(cp);
      } catch {
        return " ";
      }
    }
    const v = NAMED_ENTITIES[e.toLowerCase()];
    return v === undefined ? m : v;
  });
}

// HTML -> single-line plain text. Drops scripts/styles/comments, turns tags
// into spaces, decodes entities, folds unicode spaces and dashes, collapses
// whitespace.
export function htmlToText(html) {
  let s = String(html ?? "");
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(
    /<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi,
    " ",
  );
  s = s.replace(/<[^>]*>/g, " ");
  s = decodeEntities(s);
  s = s.replace(/[   -​  　﻿]/g, " ");
  s = s.replace(/[‐-―−]/g, "-");
  return s.replace(/\s+/g, " ").trim();
}

// "359,099,787" -> 359099787 ; "28.69%" -> 28.69 ; "" -> null
function num(s) {
  if (s == null) return null;
  const t = String(s)
    .replace(/[,\s%$]/g, "")
    .replace(/^\.+|\.+$/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const pad2 = (n) => String(n).padStart(2, "0");

function isoDate(y, m, d) {
  y = Number(y);
  m = Number(m);
  d = Number(d);
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  )
    return null;
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

const MONTHS = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const monthNum = (name) =>
  MONTHS[String(name).slice(0, 3).toLowerCase()] ?? null;

// ---------------------------------------------------------------- ZERA fuel

const ZERA_ITEMS = [
  {
    id: "petrol",
    re: /\bPetrol(?:\s+Blend)?(?:\s*\([^)]{1,20}\))?/i,
    defUnit: "litre",
  },
  { id: "diesel", re: /\bDiesel(?:\s*\([^)]{1,20}\))?/i, defUnit: "litre" },
  { id: "lpg", re: /\b(?:LPG|Liquefied\s+Petroleum\s+Gas)\b/i, defUnit: "kg" },
  { id: "electricity", re: /\bElectricity\b/i, defUnit: null },
];

function normUnit(raw, def) {
  if (!raw) return def;
  const u = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (/^(litre|liter|ltr|l)s?$/.test(u)) return "litre";
  if (/^(kg|kgs|kilogram|kilograms)$/.test(u)) return "kg";
  return u; // e.g. "first 50 units" for electricity
}

export function parseZeraFuel(html) {
  const text = htmlToText(html);
  const head = text.search(/CURRENT\s+(?:FUEL|ENERGY)\s+PRICES/i);
  if (head < 0) throw new Error('ZERA: "CURRENT FUEL PRICES" block not found');

  // "As of: 11-12-2026" sits just before or just after the heading.
  const win = text.slice(Math.max(0, head - 300), head + 300);
  const am = win.match(
    /As\s*(?:at|of)\s*:?\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})/i,
  );
  if (!am)
    throw new Error('ZERA: "As of" date not found near fuel price block');
  const asOf = isoDate(am[3], am[2], am[1]);
  if (!asOf) throw new Error(`ZERA: invalid "As of" date ${am[0]}`);

  // The block runs from the heading for a bounded window (it is ~300 chars today).
  let block = text.slice(head, head + 1500);
  const stop = block.search(/What\s+is\s+ZERA/i);
  if (stop > 0) block = block.slice(0, stop);

  const found = [];
  for (const it of ZERA_ITEMS) {
    const m = it.re.exec(block);
    if (m)
      found.push({
        ...it,
        label: m[0].trim(),
        start: m.index,
        end: m.index + m[0].length,
      });
  }
  found.sort((a, b) => a.start - b.start);

  const items = [];
  for (let i = 0; i < found.length; i++) {
    const f = found[i];
    const seg = block.slice(
      f.end,
      i + 1 < found.length ? found[i + 1].start : block.length,
    );
    const usdM =
      seg.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:US\$|USD)\b/i) ||
      seg.match(/(?:US\$|USD)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/i);
    const zwgM =
      seg.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:ZWG|ZiG)\b/i) ||
      seg.match(/(?:ZWG|ZiG)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/i);
    const unitM = seg.match(
      /(?:US\$|USD)\s*(?:per|\/)\s*([a-z0-9 ]+?)(?=\s*(?:\$|\d[\d,.]*\s*(?:zwg|zig)\b|per\s+zw|zwg|zig|$))/i,
    );
    const usd = usdM ? num(usdM[1]) : null;
    const zwg = zwgM ? num(zwgM[1]) : null;
    if (usd == null && zwg == null) continue;
    items.push({
      id: f.id,
      label: f.label,
      unit: normUnit(unitM && unitM[1], f.defUnit),
      usd,
      zwg,
    });
  }

  for (const need of ["petrol", "diesel"]) {
    const it = items.find((x) => x.id === need);
    if (!it || it.usd == null)
      throw new Error(`ZERA: ${need} USD price not found`);
  }
  for (const it of items) {
    if (it.usd != null && !(it.usd > 0 && it.usd < 1000))
      throw new Error(`ZERA: implausible USD price for ${it.id}: ${it.usd}`);
  }
  return { asOf, items };
}

// ---------------------------------------------------------------- Kariba levels

function tableRows(tableHtml) {
  const rows = [];
  for (const tr of tableHtml.matchAll(
    /<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tbody|<\/thead|<\/table|$)/gi,
  )) {
    const cells = [
      ...tr[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)(?=<t[dh]\b|<\/tr|$)/gi),
    ].map((c) => htmlToText(c[1]));
    if (cells.length) rows.push(cells);
  }
  return rows;
}

// "24-Nov", "24 Nov 2026", "24/11/2026", "2026-11-24" -> {d, m, y|null}
function parseDayCell(s) {
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{2,4})$/);
  if (m) return { y: +m[3] < 100 ? +m[3] + 2000 : +m[3], m: +m[2], d: +m[1] };
  m = s.match(
    /^(\d{1,2})(?:st|nd|rd|th)?[\s/.-]*([A-Za-z]{3,9})\.?(?:[\s/.,-]*(\d{2,4}))?$/,
  );
  if (m && monthNum(m[2]))
    return {
      y: m[3] ? (+m[3] < 100 ? +m[3] + 2000 : +m[3]) : null,
      m: monthNum(m[2]),
      d: +m[1],
    };
  m = s.match(
    /^([A-Za-z]{3,9})\.?\s*(\d{1,2})(?:st|nd|rd|th)?(?:[\s,]+(\d{4}))?$/,
  );
  if (m && monthNum(m[1]))
    return { y: m[3] ? +m[3] : null, m: monthNum(m[1]), d: +m[2] };
  return null;
}

// Range end date for year inference: Drupal "To:" field, else the narrative "as of 7th December 2026".
function karibaRangeEnd(html, text) {
  const to = html.match(
    /To:\s*<\/span>[\s\S]{0,300}?content="(\d{4})-(\d{2})-(\d{2})/i,
  );
  if (to) return Date.UTC(+to[1], +to[2] - 1, +to[3]);
  const t2 = text.match(
    /\bTo:?\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\s+(\d{4})/i,
  );
  if (t2 && monthNum(t2[2]))
    return Date.UTC(+t2[3], monthNum(t2[2]) - 1, +t2[1]);
  const asof = text.match(
    /as\s+(?:of|at)\s+(\d{1,2})(?:\s*(?:st|nd|rd|th))?\s+([A-Za-z]{3,9})\s+(\d{4})/i,
  );
  if (asof && monthNum(asof[2]))
    return Date.UTC(+asof[3], monthNum(asof[2]) - 1, +asof[1]);
  return null;
}

export function parseKaribaLevels(html, opts = {}) {
  html = String(html ?? "");
  const text = htmlToText(html);
  if (!/Kariba/i.test(text))
    throw new Error("ZRA: page does not mention Kariba");

  // Candidate tables: those with at least one row whose first cell is a date.
  const tables = [];
  for (const m of html.matchAll(/<table\b[\s\S]*?<\/table\s*>/gi)) {
    const rows = tableRows(m[0]).filter(
      (r) => r.length >= 2 && parseDayCell(r[0]),
    );
    if (rows.length) {
      const before = htmlToText(
        html.slice(Math.max(0, m.index - 3000), m.index),
      ).slice(-600);
      tables.push({ rows, header: htmlToText(m[0].slice(0, 1500)), before });
    }
  }
  if (!tables.length) throw new Error("ZRA: Kariba lake level table not found");
  const kariba = tables.filter((t) =>
    /Kariba/i.test(t.before + " " + t.header),
  );
  const use = kariba.length ? kariba : tables.length === 1 ? tables : [];
  if (!use.length)
    throw new Error("ZRA: several level tables found, none labelled Kariba");

  const endMs =
    karibaRangeEnd(html, text) ??
    (opts.now ? new Date(opts.now).getTime() : Date.now());
  const endYear = new Date(endMs).getUTCFullYear();

  const out = [];
  const seen = new Set();
  for (const t of use) {
    // Column order from the header row when present, else the page's own order.
    const hdr = t.header;
    const lastYearFirst =
      /Last\s+Year[\s\S]*This\s+Year/i.test(hdr) &&
      !/This\s+Year[\s\S]*Last\s+Year/i.test(hdr);
    for (const r of t.rows) {
      const dc = parseDayCell(r[0]);
      let y = dc.y;
      if (y == null) {
        y = endYear;
        // Rows later than the range end (plus slack) belong to the previous year (Dec->Jan wrap).
        if (Date.UTC(y, dc.m - 1, dc.d) > endMs + 2 * 86400000) y -= 1;
      }
      const date = isoDate(y, dc.m, dc.d);
      if (!date || seen.has(date)) continue;
      seen.add(date);
      let [a, b, c, d] = [r[1], r[2], r[3], r[4]];
      if (lastYearFirst) [a, b, c, d] = [c, d, a, b];
      out.push({
        date,
        level_m: num(a),
        storage_pct: num(b),
        last_year_level_m: num(c),
        last_year_storage_pct: num(d),
      });
    }
  }
  out.sort((p, q) => (p.date < q.date ? -1 : p.date > q.date ? 1 : 0));
  if (!out.some((r) => r.level_m != null))
    throw new Error("ZRA: Kariba table has no level values");
  for (const r of out) {
    if (r.level_m != null && !(r.level_m > 450 && r.level_m < 500))
      throw new Error(
        `ZRA: implausible Kariba level ${r.level_m} on ${r.date}`,
      );
  }
  return out;
}

// ---------------------------------------------------------------- TIMB ticker

const SCALE = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mn: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
};

function scaled(n, word) {
  if (n == null) return null;
  const k = word ? SCALE[word.toLowerCase()] : 1;
  return k ? Math.round(n * k * 100) / 100 : n;
}

export function parseTimbTicker(html) {
  html = String(html ?? "");
  // Prefer the marquee (the ticker); fall back to the whole page text.
  let src = null;
  for (const m of html.matchAll(/<marquee\b[\s\S]*?<\/marquee\s*>/gi)) {
    const t = htmlToText(m[0]);
    if (/MASS/i.test(t)) {
      src = t;
      break;
    }
  }
  if (!src) {
    const text = htmlToText(html);
    const i = text.search(/SOLD\s*MASS|YTD\s*MASS/i);
    if (i < 0) throw new Error("TIMB: sales ticker not found");
    src = text.slice(Math.max(0, i - 200), i + 600);
  }

  const N = "(\\d[\\d,]*(?:\\.\\d+)?)";
  const MULT = "(?:\\s*(thousand|million|billion|mn|bn|[kmb])\\b)?";
  const dateM = src.match(
    /DATE\s*:?\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{2,4})/i,
  );
  if (!dateM) throw new Error("TIMB: ticker date not found");
  const date = isoDate(dateM[3], dateM[2], dateM[1]);
  if (!date) throw new Error(`TIMB: invalid ticker date ${dateM[0]}`);

  const dayM = src.match(/\bDAY\s*(?:NO\.?|NUMBER)?\s*:?\s*(\d{1,3})\b/i);
  const soldM = src.match(new RegExp(`SOLD\\s*MASS\\s*:?\\s*${N}${MULT}`, "i"));
  const ytdM = src.match(new RegExp(`YTD\\s*MASS\\s*:?\\s*${N}${MULT}`, "i"));
  const avgM = src.match(
    new RegExp(`AVERAGE\\s*PRICE\\s*:?\\s*(?:US\\$|USD|\\$)?\\s*${N}`, "i"),
  );
  const valM = src.match(
    new RegExp(`YTD\\s*VALUE\\s*:?\\s*(?:US\\$|USD|\\$)?\\s*${N}${MULT}`, "i"),
  );

  const res = {
    date,
    day: dayM ? Number(dayM[1]) : null,
    sold_kg: soldM ? scaled(num(soldM[1]), soldM[2]) : null,
    ytd_kg: ytdM ? scaled(num(ytdM[1]), ytdM[2]) : null,
    avg_price_usd_per_kg: avgM ? num(avgM[1]) : null,
    ytd_value_usd: valM ? scaled(num(valM[1]), valM[2]) : null,
  };
  if (res.sold_kg == null && res.ytd_kg == null)
    throw new Error("TIMB: ticker has no sold or YTD mass");
  if (
    res.avg_price_usd_per_kg != null &&
    !(res.avg_price_usd_per_kg > 0 && res.avg_price_usd_per_kg < 50)
  ) {
    throw new Error(
      `TIMB: implausible average price ${res.avg_price_usd_per_kg}`,
    );
  }
  return res;
}

// Source notices captured from each page (for a licence/attribution field).
export const SOURCE_NOTICES = {
  zera: "Copyright: © 2026 ZERA. All Rights Reserved (footer links: Disclaimer, Terms Of Use, Privacy Policy)",
  zra: "Copyright 2026 Zambezi River Authority. All Rights Reserved | Disclaimer | Privacy",
  timb: "Copyright © 2026 TIMB",
};
