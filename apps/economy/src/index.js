// Zimbabwe economy dashboard on a Cloudflare Worker.
//   GET / and /<topic>      the pages Astro built from site/ (Mzizi app shell, nyuchi brand)
//   GET /data/<series>.csv  one open series' full history (World Bank, US Geological Survey)
//   GET /api/data           comparison series (World Bank, IMF, ZIMSTAT) back to 1960, neighbours,
//                           exchange rates, dated datasets, turning points, ZIMSTAT release check
//   GET /api/weather        current weather in the ten provincial capitals (mukoko weather, service binding)
//   GET /api/provinces      province outlines with population and poverty figures (GeoJSON)
//   GET /maps/v1/...        Nyuchi Maps basemap (styles, tiles, fonts, sprites) through a service binding
import { getCookie } from "@bundu/server/cookies";
import { csvPath, loadFigures } from "./figures.js";
import {
  pageFor,
  fillPage,
  sitemap,
  ROBOTS,
  llms,
  SHARE_IMAGE,
} from "./render.js";
import { loadCharts, loadRegion, checkZimstat, SOURCES } from "./sources.js";
import { loadWeather } from "./weather.js";
import {
  ZIMSTAT_CPI,
  CHINA_FINANCE,
  PROVINCES,
  PROVINCE_SOURCES,
  TOURISM_LATEST,
  EVENTS,
} from "./datasets.js";
import { loadProvinceShapes } from "./geo.js";

// A short reason for a failed fetch, safe to show: the message only, never a stack trace.
const reason = (err) =>
  err instanceof Error
    ? String(err.message).split("\n")[0]
    : "unexpected error";

const DATA_SECONDS = 6 * 60 * 60;
const WEATHER_SECONDS = 15 * 60;
const MAPS_ORIGIN = "https://maps.nyuchi.com";
const CACHE_VERSION = "9";
// AppShell saves the sidebar choice here (its `persist` prop in site/components/Frame.astro).
const SIDEBAR_COOKIE = "zim_economy_sidebar";

const withCache = (res, seconds) => {
  const out = new Response(res.body, res);
  out.headers.set("cache-control", `public, max-age=${seconds}`);
  return out;
};

function json(body, maxAge, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${maxAge}`,
      "access-control-allow-origin": "*",
    },
  });
}

// Serve from the edge cache. A copy is kept for a week; once it is older than its fresh time it is
// still served at once while a new copy is built in the background, so a slow or failing source
// never holds up a page load.
const KEEP_SECONDS = 7 * 24 * 60 * 60;
const PARTIAL_SECONDS = 5 * 60;
async function cached(
  request,
  ctx,
  path,
  build,
  freshSeconds,
  keepSeconds = KEEP_SECONDS,
) {
  const cache = caches.default;
  // Version the cache key so a new deploy never serves an older shape of the answer.
  const key = new Request(
    new URL(path + "?v=" + CACHE_VERSION, request.url).toString(),
  );
  // An answer with a part missing is kept too, but counts as fresh for five minutes only, so the
  // missing part is asked for again soon without every page view rebuilding the whole answer.
  const store = (res, complete) => {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("cache-control", `public, max-age=${keepSeconds}`);
    copy.headers.set(
      "x-fresh-until",
      String(Date.now() + (complete ? freshSeconds : PARTIAL_SECONDS) * 1000),
    );
    copy.headers.set("x-complete", complete ? "1" : "0");
    return cache.put(key, copy);
  };
  const hit = await cache.match(key);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set(
      "cache-control",
      `public, max-age=${Math.min(freshSeconds, 300)}`,
    );
    res.headers.delete("x-fresh-until");
    res.headers.delete("x-complete");
    // A complete copy is only replaced by another complete one.
    const wasComplete = hit.headers.get("x-complete") !== "0";
    if (Date.now() > Number(hit.headers.get("x-fresh-until") || 0)) {
      ctx.waitUntil(
        build()
          .then(({ res: fresh, complete }) =>
            complete || !wasComplete ? store(fresh, complete) : null,
          )
          .catch(() => null),
      );
      res.headers.set("x-served", "stale-while-refreshing");
    }
    return res;
  }
  const { res, complete } = await build();
  ctx.waitUntil(store(res, complete));
  return res;
}

// Zimbabwe's top trading partners and its trade with each since 2010, from the data API's D1
// (the IMF's International Trade in Goods by partner country). Indonesia and the United Kingdom
// are always included, so they can be compared even when they aren't in the top ten.
const ALSO_SHOW = ["IDN", "GBR"];
async function loadTrade(env) {
  if (!env.DATA) return { ok: false, error: "Data API not bound" };
  const get = async (path) => {
    const r = await env.DATA.fetch("https://api.travel-info.co.zw" + path);
    if (!r.ok) throw new Error(`Data API answered ${r.status}`);
    return r.json();
  };
  try {
    const top = await get("/v1/trade/partners?limit=10");
    const codes = [
      ...top.data.map((p) => p.partner),
      ...ALSO_SHOW.filter((c) => !top.data.some((p) => p.partner === c)),
    ];
    const series = await get(`/v1/trade?partner=${codes.join(",")}`);
    const src = Object.values(series.sources || {})[0] || null;
    return {
      ok: true,
      year: top.year,
      top: top.data,
      partners: codes.map((c) => ({
        code: c,
        name: series.meta.partners[c],
        top: top.data.some((p) => p.partner === c),
        points: series.data
          .filter((r) => r.partner === c)
          .sort((a, b) => a.year - b.year)
          .map((r) => ({
            year: r.year,
            exports: r.exports_usd,
            imports: r.imports_usd,
            balance: r.balance_usd,
          })),
      })),
      source: src && {
        name: src.publisher + ", " + src.name,
        url: src.url,
        licence: src.licence,
        licence_url: src.licence_url,
      },
      retrievedAt: series.data.reduce(
        (a, r) => (r.retrieved_at > a ? r.retrieved_at : a),
        "",
      ),
    };
  } catch (err) {
    return { ok: false, error: reason(err) };
  }
}

// Each topic's series from the data API (mining, farming, energy, cost of living, money and
// government): production, prices, rates and budgets, each with its sources.
const TOPICS = [
  "mining",
  "farming",
  "energy",
  "cost_of_living",
  "money",
  "government",
  "tourism",
];
async function loadTopic(env, topic) {
  if (!env.DATA) return { ok: false, error: "Data API not bound" };
  try {
    const r = await env.DATA.fetch(
      `https://api.travel-info.co.zw/v1/topics/${topic}`,
    );
    if (!r.ok) throw new Error(`Data API answered ${r.status}`);
    const d = await r.json();
    return {
      ok: d.data.some((s) => s.points.length),
      series: d.data,
      sources: Object.values(d.sources || {}).map((s) => ({
        id: s.id,
        name: s.publisher + ", " + s.name,
        url: s.url,
        licence: s.licence,
      })),
      note: d.meta && d.meta.note,
    };
  } catch (err) {
    return { ok: false, error: reason(err) };
  }
}
async function loadTopics(env) {
  const all = await Promise.all(TOPICS.map((t) => loadTopic(env, t)));
  return Object.fromEntries(TOPICS.map((t, i) => [t, all[i]]));
}

// The Reserve Bank's newest official rates per US dollar, from the data API's daily record.
async function loadFx(env) {
  if (!env.DATA) return { ok: false, error: "Data API not bound" };
  try {
    const r = await env.DATA.fetch(
      "https://api.travel-info.co.zw/v1/rates/latest",
    );
    if (!r.ok) throw new Error(`Data API answered ${r.status}`);
    const rows = (await r.json()).data.filter((x) => x.source === "rbz");
    const zig = rows.find((x) => x.currency === "ZWG");
    if (!zig) throw new Error("No ZiG rate held");
    return {
      ok: true,
      date: zig.date,
      source: "Reserve Bank of Zimbabwe",
      url: zig.source_url,
      perUsd: Object.fromEntries(rows.map((x) => [x.currency, x.per_usd])),
    };
  } catch (err) {
    return { ok: false, error: reason(err) };
  }
}

// The figures a page is written with. They are kept for a day at most: once they are an hour old
// the next visit still gets them at once and a new copy is read behind it. The first visit in a
// place with no copy waits for the database, but never longer than FIGURES_WAIT_MS; after that the
// page goes out without them and the copy is ready for the next one.
const FIGURES_SECONDS = 60 * 60;
const FIGURES_KEEP_SECONDS = 24 * 60 * 60;
const FIGURES_WAIT_MS = 4000;
async function pageFigures(request, env, ctx, slug) {
  const got = cached(
    request,
    ctx,
    `/_figures/${slug || "index"}`,
    async () => {
      const figures = await loadFigures(env, slug, loadWeather);
      return {
        res: json(figures, FIGURES_SECONDS),
        complete: figures.complete,
      };
    },
    slug === "weather" ? WEATHER_SECONDS : FIGURES_SECONDS,
    FIGURES_KEEP_SECONDS,
  )
    .then((res) => res.json())
    .catch((err) => {
      console.error(`Figures for /${slug} couldn't be read`, err);
      return null;
    });
  ctx.waitUntil(got);
  let timer;
  const late = new Promise((done) => {
    timer = setTimeout(() => done(null), FIGURES_WAIT_MS);
  });
  return Promise.race([got, late]).finally(() => clearTimeout(timer));
}

// One open series as a CSV file, straight from the data API. Only the series in OPEN_FILES have
// one: their publishers let anyone pass them on.
async function openCsv(id, env, origin) {
  const path = csvPath(id);
  if (!path || !env.DATA) return new Response("Not found", { status: 404 });
  const r = await env.DATA.fetch("https://api.travel-info.co.zw" + path);
  if (!r.ok)
    return new Response("This file isn't available just now", { status: 503 });
  return new Response(r.body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="zimbabwe-${id}.csv"`,
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
      link: `<${origin}/sources>; rel="describedby"`,
    },
  });
}

async function apiData(request, env, ctx) {
  return cached(
    request,
    ctx,
    "/api/data",
    async () => {
      const [charts, fx, region, zimstatWatch, trade, topics] =
        await Promise.all([
          loadCharts(),
          loadFx(env),
          loadRegion(),
          checkZimstat({
            cpiKey: ZIMSTAT_CPI.monthKey,
            tourismKey: TOURISM_LATEST.quarterKey,
          }).catch((err) => ({ error: reason(err) })),
          loadTrade(env),
          loadTopics(env),
        ]);
      const body = {
        fetchedAt: new Date().toISOString(),
        sources: SOURCES,
        charts,
        region,
        fx,
        zimstatCpi: ZIMSTAT_CPI,
        tourismLatest: TOURISM_LATEST,
        zimstatWatch,
        chinaFinance: CHINA_FINANCE,
        trade,
        topics,
        events: EVENTS,
      };
      const complete =
        fx.ok &&
        charts.every((c) => c.series.every((s) => s.ok)) &&
        region.every((r) => r.ok) &&
        trade.ok &&
        Object.values(topics).every((t) => t.ok);
      return { res: json(body, DATA_SECONDS), complete };
    },
    DATA_SECONDS,
  );
}

async function apiWeather(request, env, ctx) {
  return cached(
    request,
    ctx,
    "/api/weather",
    async () => {
      try {
        const { source, provider, via, cities } = await loadWeather(env);
        return {
          res: json(
            {
              fetchedAt: new Date().toISOString(),
              source,
              provider,
              via,
              cities,
            },
            WEATHER_SECONDS,
          ),
          complete: true,
        };
      } catch (err) {
        return {
          res: json({ error: reason(err), cities: [] }, 60, 502),
          complete: false,
        };
      }
    },
    WEATHER_SECONDS,
  );
}

async function apiProvinces(request, ctx) {
  return cached(
    request,
    ctx,
    "/api/provinces",
    async () => {
      let shapes = null,
        error = null;
      try {
        shapes = await loadProvinceShapes();
      } catch (err) {
        error = reason(err);
      }
      const features = Object.entries(PROVINCES).map(([name, d]) => ({
        type: "Feature",
        geometry: shapes ? shapes[name] || null : null,
        properties: {
          name,
          ...d,
          density: d.pop2022 / d.areaKm2,
          growth: ((d.pop2022 - d.pop2012) / d.pop2012) * 100,
        },
      }));
      const body = {
        type: "FeatureCollection",
        features,
        sources: PROVINCE_SOURCES,
        outlineError: error,
      };
      return { res: json(body, error ? 300 : 24 * 60 * 60), complete: !error };
    },
    24 * 60 * 60,
  );
}

// Nyuchi Maps through the service binding. Absolute maps.nyuchi.com URLs in styles and
// TileJSON are rewritten to this origin, so the browser only ever talks to this site.
async function maps(request, env, ctx, url) {
  if (!env.MAPS) return new Response("Map service not bound", { status: 503 });
  const upstreamPath = url.pathname.replace(/^\/maps/, "");
  if (
    !/^\/v1\/(styles|tiles|tiles\.json|fonts|sprites|sources)/.test(
      upstreamPath,
    )
  )
    return new Response("Not found", { status: 404 });
  const cache = caches.default;
  const key = new Request(url.toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const upstream = await env.MAPS.fetch(
    new Request(MAPS_ORIGIN + upstreamPath + url.search, {
      headers: { origin: url.origin },
    }),
  );
  if (!upstream.ok)
    return new Response(upstream.body, { status: upstream.status });
  const type = upstream.headers.get("content-type") || "";
  let res;
  if (type.includes("json")) {
    const text = (await upstream.text())
      .split(MAPS_ORIGIN)
      .join(url.origin + "/maps");
    res = new Response(text, {
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=86400",
      },
    });
  } else {
    const headers = new Headers({
      "content-type": type || "application/octet-stream",
      "cache-control": "public, max-age=604800",
    });
    // The runtime hands us the decoded body; it re-compresses for the browser itself.
    res = new Response(upstream.body, { headers });
  }
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response("Method not allowed", { status: 405 });
    if (url.pathname === "/api/data") return apiData(request, env, ctx);
    if (url.pathname === "/api/weather") return apiWeather(request, env, ctx);
    if (url.pathname === "/api/provinces") return apiProvinces(request, ctx);
    if (url.pathname.startsWith("/maps/")) return maps(request, env, ctx, url);
    if (url.pathname === "/favicon.ico" || url.pathname === "/favicon.svg")
      return withCache(
        await env.ASSETS.fetch(new URL("/favicon.svg", url.origin).toString()),
        604800,
      );
    const text = (body, type, seconds = 3600) =>
      new Response(body, {
        headers: {
          "content-type": type,
          "cache-control": `public, max-age=${seconds}`,
        },
      });
    if (url.pathname === "/robots.txt")
      return text(ROBOTS, "text/plain; charset=utf-8", 86400);
    if (url.pathname === "/llms.txt")
      return text(
        llms(await pageFigures(request, env, ctx, "")),
        "text/plain; charset=utf-8",
      );
    if (url.pathname === "/sitemap.xml") {
      const f = await pageFigures(request, env, ctx, "");
      const zig = f && (f.rates || []).find((r) => r.currency === "ZWG");
      return text(
        sitemap(zig ? { "": zig.date, "exchange-rates": zig.date } : {}),
        "application/xml; charset=utf-8",
      );
    }
    const file = /^\/data\/(\w+)\.csv$/.exec(url.pathname);
    if (file) return openCsv(file[1], env, url.origin);
    if (url.pathname === SHARE_IMAGE)
      return withCache(
        await env.ASSETS.fetch(new URL(SHARE_IMAGE, url.origin).toString()),
        86400,
      );
    if (url.pathname !== "/" && url.pathname.endsWith("/"))
      return Response.redirect(
        url.origin + url.pathname.replace(/\/+$/, "") + url.search,
        301,
      );
    if (url.pathname === "/index.html")
      return Response.redirect(url.origin + "/" + url.search, 301);
    const page = pageFor(url.pathname);
    if (page) {
      const [built, figures] = await Promise.all([
        env.ASSETS.fetch(
          new URL(`/${page.slug || "index"}.html`, url.origin).toString(),
        ),
        pageFigures(request, env, ctx, page.slug),
      ]);
      if (!built.ok) return new Response("Page not built", { status: 500 });
      const collapsed =
        getCookie(request.headers.get("cookie"), SIDEBAR_COOKIE) ===
        "collapsed";
      return new Response(
        fillPage(await built.text(), page, figures, { collapsed }),
        {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "public, max-age=300",
            vary: "Cookie",
            "x-content-type-options": "nosniff",
            "referrer-policy": "strict-origin-when-cross-origin",
          },
        },
      );
    }
    return new Response("Not found", { status: 404 });
  },
};
