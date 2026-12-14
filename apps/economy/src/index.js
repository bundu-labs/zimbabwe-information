// Zimbabwe economy dashboard on a Cloudflare Worker.
//   GET /                   the dashboard page (Mzizi app shell, nyuchi brand)
//   GET /api/data           comparison series (World Bank, IMF, ZIMSTAT) back to 1960, neighbours,
//                           exchange rates, dated datasets, turning points, ZIMSTAT release check
//   GET /api/weather        current weather in the ten provincial capitals (mukoko weather, service binding)
//   GET /api/provinces      province outlines with population and poverty figures (GeoJSON)
//   GET /maps/v1/...        Nyuchi Maps basemap (styles, tiles, fonts, sprites) through a service binding
import PAGE from "./page.html";
import { pageFor, renderPage, sitemap, ROBOTS, llms } from "./render.js";
import {
  loadCharts,
  loadFx,
  loadRegion,
  checkZimstat,
  SOURCES,
} from "./sources.js";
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
const CACHE_VERSION = "8";
// The Zimbabwe Travel Information mark (favicon.svg at the repo root), served as the icon.
const FAVICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 375 375"><path fill="#07c983" d="M 245.238281 209.191406 L 250.949219 201.738281 C 257.246094 193.527344 312.429688 120.515625 312.429688 85.941406 C 312.429688 48.890625 282.289062 18.75 245.238281 18.75 C 208.1875 18.75 178.046875 48.890625 178.046875 85.941406 C 178.046875 120.515625 233.234375 193.527344 239.527344 201.738281 Z M 245.238281 33.148438 C 274.347656 33.148438 298.03125 56.832031 298.03125 85.941406 C 298.03125 108.539062 263.96875 159.742188 245.238281 185.332031 C 226.507812 159.742188 192.445312 108.539062 192.445312 85.941406 C 192.445312 56.832031 216.128906 33.148438 245.238281 33.148438 Z M 245.238281 33.148438 " fill-opacity="1" fill-rule="nonzero"/><path fill="#07c983" d="M 269.582031 85.941406 C 269.582031 72.523438 258.664062 61.605469 245.242188 61.605469 C 231.824219 61.605469 220.898438 72.523438 220.898438 85.941406 C 220.898438 99.359375 231.820312 110.28125 245.238281 110.28125 C 258.65625 110.28125 269.582031 99.359375 269.582031 85.941406 Z M 235.296875 85.941406 C 235.296875 80.460938 239.757812 76.003906 245.238281 76.003906 C 250.71875 76.003906 255.179688 80.460938 255.179688 85.941406 C 255.179688 91.421875 250.71875 95.882812 245.238281 95.882812 C 239.757812 95.882812 235.296875 91.421875 235.296875 85.941406 Z M 235.296875 85.941406 " fill-opacity="1" fill-rule="nonzero"/><path fill="#07c983" d="M 323.011719 119.527344 C 320.71875 116.277344 316.222656 115.5 312.976562 117.800781 C 309.726562 120.09375 308.957031 124.585938 311.25 127.835938 C 327.464844 150.800781 336.035156 177.851562 336.035156 206.0625 C 336.035156 280.9375 275.121094 341.851562 200.242188 341.851562 C 146.292969 341.851562 99.601562 310.222656 77.710938 264.546875 C 77.84375 264.546875 77.972656 264.550781 78.109375 264.550781 C 96.316406 264.550781 117.199219 261.871094 137.503906 257.183594 C 153.800781 253.421875 169.367188 248.4375 183.050781 242.71875 L 174.929688 259.835938 C 173.226562 263.425781 174.757812 267.71875 178.347656 269.421875 C 179.347656 269.898438 180.398438 270.121094 181.429688 270.121094 C 184.121094 270.121094 186.710938 268.601562 187.9375 266.007812 L 205.140625 229.746094 C 206.839844 226.15625 205.3125 221.863281 201.71875 220.15625 C 201.261719 219.941406 200.796875 219.777344 200.320312 219.664062 L 167.589844 194.792969 C 164.421875 192.394531 159.90625 193.003906 157.5 196.171875 C 155.09375 199.335938 155.710938 203.855469 158.878906 206.257812 L 185.015625 226.117188 C 170.496094 232.898438 152.917969 238.839844 134.261719 243.152344 C 109.621094 248.847656 88.128906 250.605469 71.761719 249.957031 C 67.039062 236.179688 64.445312 221.425781 64.445312 206.0625 C 64.445312 145.699219 104.9375 91.992188 162.917969 75.460938 C 166.738281 74.371094 168.957031 70.386719 167.867188 66.5625 C 166.777344 62.738281 162.789062 60.519531 158.96875 61.613281 C 94.839844 79.902344 50.050781 139.304688 50.050781 206.0625 C 50.050781 208.445312 50.121094 210.8125 50.234375 213.164062 C 37.039062 217.917969 30.152344 227.320312 28.183594 230.40625 C 26.082031 233.695312 23.796875 238.550781 24.820312 242.984375 C 27.605469 255.027344 41.828125 261.503906 61.5625 263.683594 C 84.210938 317.980469 137.835938 356.25 200.242188 356.25 C 283.058594 356.25 350.433594 288.875 350.433594 206.0625 C 350.433594 174.855469 340.953125 144.9375 323.011719 119.527344 Z M 39.09375 240.464844 C 39.941406 238.089844 44.042969 232.070312 51.703125 228.21875 C 52.722656 235.109375 54.234375 241.832031 56.164062 248.378906 C 46.589844 246.660156 40.539062 243.808594 39.09375 240.464844 Z M 39.09375 240.464844 " fill-opacity="1" fill-rule="nonzero"/></svg>';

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
async function cached(request, ctx, path, build, freshSeconds) {
  const cache = caches.default;
  // Version the cache key so a new deploy never serves an older shape of the answer.
  const key = new Request(
    new URL(path + "?v=" + CACHE_VERSION, request.url).toString(),
  );
  // An answer with a part missing is kept too, but counts as fresh for five minutes only, so the
  // missing part is asked for again soon without every page view rebuilding the whole answer.
  const store = (res, complete) => {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("cache-control", `public, max-age=${KEEP_SECONDS}`);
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

// The figures as last cached, without fetching anything: pages use them for a short written
// summary when they are there, and render without one when they aren't.
async function peekData(request) {
  try {
    const key = new Request(
      new URL("/api/data?v=" + CACHE_VERSION, request.url).toString(),
    );
    const hit = await caches.default.match(key);
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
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
          loadFx(),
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
      return new Response(FAVICON, {
        headers: {
          "content-type": "image/svg+xml",
          "cache-control": "public, max-age=604800",
        },
      });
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
      return text(llms(), "text/plain; charset=utf-8", 86400);
    if (url.pathname === "/sitemap.xml") {
      const d = await peekData(request);
      return text(
        sitemap((d && d.fetchedAt) || new Date().toISOString()),
        "application/xml; charset=utf-8",
      );
    }
    if (url.pathname !== "/" && url.pathname.endsWith("/"))
      return Response.redirect(
        url.origin + url.pathname.replace(/\/+$/, "") + url.search,
        301,
      );
    if (url.pathname === "/index.html")
      return Response.redirect(url.origin + "/" + url.search, 301);
    const page = pageFor(url.pathname);
    if (page) {
      return new Response(renderPage(PAGE, page, await peekData(request)), {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
          "x-content-type-options": "nosniff",
          "referrer-policy": "strict-origin-when-cross-origin",
        },
      });
    }
    return new Response("Not found", { status: 404 });
  },
};
