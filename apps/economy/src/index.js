// Zimbabwe economy dashboard on a Cloudflare Worker.
//   GET /                   the dashboard page (Mzizi app shell, nyuchi brand)
//   GET /api/data           comparison series (World Bank, IMF, ZIMSTAT) back to 1960, neighbours,
//                           exchange rates, dated datasets, turning points, ZIMSTAT release check
//   GET /api/weather        current weather in the ten provincial capitals (mukoko weather, service binding)
//   GET /api/provinces      province outlines with population and poverty figures (GeoJSON)
//   GET /maps/v1/...        Nyuchi Maps basemap (styles, tiles, fonts, sprites) through a service binding
import PAGE from "./page.html";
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
    ? err.message.split("\n")[0]
    : typeof err === "string"
      ? err
      : "unexpected error";

const DATA_SECONDS = 6 * 60 * 60;
const WEATHER_SECONDS = 15 * 60;
const MAPS_ORIGIN = "https://maps.nyuchi.com";
const CACHE_VERSION = "4";
// The same gold hexagon the page uses as its icon, so browsers asking for /favicon.ico get an answer.
const FAVICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#FFD740"/></svg>';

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
// never holds up a page load. Only answers where every part succeeded are stored.
const KEEP_SECONDS = 7 * 24 * 60 * 60;
async function cached(request, ctx, path, build, freshSeconds) {
  const cache = caches.default;
  // Version the cache key so a new deploy never serves an older shape of the answer.
  const key = new Request(
    new URL(path + "?v=" + CACHE_VERSION, request.url).toString(),
  );
  const store = (res) => {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("cache-control", `public, max-age=${KEEP_SECONDS}`);
    copy.headers.set("x-fresh-until", String(Date.now() + freshSeconds * 1000));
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
    if (Date.now() > Number(hit.headers.get("x-fresh-until") || 0)) {
      ctx.waitUntil(
        build()
          .then(({ res: fresh, complete }) => (complete ? store(fresh) : null))
          .catch(() => null),
      );
      res.headers.set("x-served", "stale-while-refreshing");
    }
    return res;
  }
  const { res, complete } = await build();
  if (complete) ctx.waitUntil(store(res));
  return res;
}

async function apiData(request, ctx) {
  return cached(
    request,
    ctx,
    "/api/data",
    async () => {
      const [charts, fx, region, zimstatWatch] = await Promise.all([
        loadCharts(),
        loadFx(),
        loadRegion(),
        checkZimstat({
          cpiKey: ZIMSTAT_CPI.monthKey,
          tourismKey: TOURISM_LATEST.quarterKey,
        }).catch((err) => ({ error: reason(err) })),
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
        events: EVENTS,
      };
      const complete =
        fx.ok &&
        charts.every((c) => c.series.every((s) => s.ok)) &&
        region.every((r) => r.ok);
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
    if (url.pathname === "/api/data") return apiData(request, ctx);
    if (url.pathname === "/api/weather") return apiWeather(request, env, ctx);
    if (url.pathname === "/api/provinces") return apiProvinces(request, ctx);
    if (url.pathname.startsWith("/maps/")) return maps(request, env, ctx, url);
    if (url.pathname === "/favicon.ico")
      return new Response(FAVICON, {
        headers: {
          "content-type": "image/svg+xml",
          "cache-control": "public, max-age=604800",
        },
      });
    if (url.pathname === "/robots.txt")
      return new Response("User-agent: *\nAllow: /\n", {
        headers: {
          "content-type": "text/plain",
          "cache-control": "public, max-age=86400",
        },
      });
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(PAGE, {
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
