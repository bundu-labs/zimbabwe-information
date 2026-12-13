// travel-info-edge: sits in front of www.travel-info.co.zw.
//
// It serves the Mintlify site unchanged and adds one JSON-LD script to the
// <head> of HTML pages, because Mintlify strips <script> from MDX (issue #66).
// The data is apps/edge/schema.json in this public repo, generated from the
// site's own pages by scripts/build-schema.mjs. The Worker reads it from the
// main branch, so merging a regenerated schema.json updates the site with no
// redeploy.
//
// Routing follows Mintlify's Cloudflare Worker guide: proxy to
// <subdomain>.mintlify.site with X-Forwarded-Host set to our domain, and let
// certificate and domain verification paths through to the origin untouched.

const ORIGIN_HOST = "zimbabwe-travel-info.mintlify.site";
const PUBLIC_HOST = "www.travel-info.co.zw";
// SCHEMA_URL can be overridden with a plain-text binding of the same name.
const SCHEMA_URL =
  "https://raw.githubusercontent.com/bundu-labs/zimbabwe-information/main/apps/edge/schema.json";
const SCHEMA_TTL_SECONDS = 3600;

const PASS_THROUGH = ["/.well-known/acme-challenge/", "/.well-known/vercel/"];

let schemaCache = null;
let schemaLoadedAt = 0;

async function loadSchema(schemaUrl) {
  const now = Date.now();
  if (schemaCache && now - schemaLoadedAt < SCHEMA_TTL_SECONDS * 1000)
    return schemaCache;
  try {
    const res = await fetch(schemaUrl, {
      cf: { cacheTtl: SCHEMA_TTL_SECONDS, cacheEverything: true },
    });
    if (res.ok) {
      schemaCache = await res.json();
      schemaLoadedAt = now;
    }
  } catch {
    // Keep the last good copy, or serve pages without added schema.
  }
  return schemaCache;
}

function pagePath(pathname) {
  let p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") p = "/introduction";
  return p;
}

function jsonLd(schema, pathname) {
  const nodes = schema.pages?.[pagePath(pathname)] ?? [];
  const graph = {
    "@context": "https://schema.org",
    "@graph": [schema.organization, ...nodes],
  };
  // Escape "<" so page text can never close the script element.
  return JSON.stringify(graph).replace(/</g, "\\u003c");
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);

    if (PASS_THROUGH.some((p) => url.pathname.startsWith(p))) {
      return fetch(request);
    }

    const upstream = new URL(url);
    upstream.protocol = "https:";
    upstream.hostname = ORIGIN_HOST;
    upstream.port = "";

    const headers = new Headers(request.headers);
    headers.set("X-Forwarded-Host", PUBLIC_HOST);
    headers.set("X-Forwarded-Proto", "https");
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) headers.set("X-Forwarded-For", ip);

    let response;
    try {
      response = await fetch(upstream, {
        method: request.method,
        headers,
        body: ["GET", "HEAD"].includes(request.method)
          ? undefined
          : request.body,
        redirect: "manual",
      });
    } catch {
      // If the Mintlify origin can't be reached this way, fall back to the
      // DNS origin so the site keeps working.
      return fetch(request);
    }

    // Keep redirects on our own domain.
    const location = response.headers.get("Location");
    if (location && location.includes(ORIGIN_HOST)) {
      response = new Response(response.body, response);
      response.headers.set(
        "Location",
        location.replaceAll(ORIGIN_HOST, PUBLIC_HOST),
      );
    }

    const type = response.headers.get("Content-Type") || "";
    if (
      request.method !== "GET" ||
      response.status !== 200 ||
      !type.includes("text/html")
    ) {
      return response;
    }

    const schema = await loadSchema(env.SCHEMA_URL || SCHEMA_URL);
    if (!schema) return response;

    const script =
      '<script type="application/ld+json" data-edge="travel-info">' +
      jsonLd(schema, url.pathname) +
      "</script>";
    return new HTMLRewriter()
      .on("head", {
        element(el) {
          el.append(script, { html: true });
        },
      })
      .transform(response);
  },
};
