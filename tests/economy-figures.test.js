// The figures the Zim Economy Worker writes into its pages (apps/economy/src/figures.js and
// render.js), read here from a stand-in for the data API that holds real rows from December 2026.
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import {
  csvPath,
  describe as words,
  loadFigures,
  OPEN_FILES,
  PUBLISHERS,
} from "../apps/economy/src/figures.js";
import { PAGES } from "../apps/economy/src/pages.js";
import {
  fillPage,
  llms,
  MARK,
  pageFor,
  sitemap,
} from "../apps/economy/src/render.js";

const point = (source, period, value, more = {}) => ({
  country: "ZWE",
  source,
  period,
  year: Number(period.slice(0, 4)),
  value,
  forecast: false,
  source_url: `https://example.org/${source}`,
  retrieved_at: "2026-12-26T01:30:22.177Z",
  ...more,
});
const forecast = (period, value) =>
  point("imf", period, value, { forecast: true });

const INDICATORS = {
  gdp_growth: [
    point("wb", "2024", 1.742065),
    point("imf", "2025", 8.3),
    point("wb", "2025", 8.28703),
    forecast("2026", 5),
    forecast("2031", 3),
    point("wb", "2025", 0.946095, { country: "ZAF" }),
    point("wb", "2025", 5.386271, { country: "ZMB" }),
    point("wb", "2025", -0.7338983, { country: "BWA" }),
    point("wb", "2025", -0.168685, { country: "MOZ" }),
  ],
  gdp_usd: [
    point("wb", "2025", 48.7637234980328),
    point("imf", "2025", 58.29),
    forecast("2026", 65.916),
  ],
  government_debt: [
    point("imf", "2025", 38),
    forecast("2026", 33.5),
    forecast("2031", 25.7),
  ],
};
const TOPICS = {
  government: [
    {
      id: "government_debt",
      title: "Government debt",
      unit: "gross, % of GDP",
      fmt: "pct",
      // As the data API answered before it marked forecasts: no flag on the points.
      points: INDICATORS.government_debt.map(({ forecast: _, ...p }) => p),
    },
  ],
  energy: [
    {
      id: "fuel_petrol_usd",
      title: "Petrol price",
      unit: "US$ a litre",
      fmt: "usd",
      points: [point("zera", "2026-12-11", 1.98)],
    },
    {
      id: "fuel_diesel_usd",
      title: "Diesel price",
      unit: "US$ a litre",
      fmt: "usd",
      points: [point("zera", "2026-12-11", 2.01)],
    },
  ],
  mining: [
    {
      id: "mining_gold",
      title: "Gold",
      unit: "kilograms of gold",
      fmt: "kg",
      points: [point("usgs", "2018", 35054), point("usgs", "2022", 37355)],
    },
  ],
};
const rate = (date, currency, per_usd, source = "rbz") => ({
  date,
  currency,
  per_usd,
  bid: per_usd * 0.98,
  ask: per_usd * 1.02,
  source,
  source_url: "https://example.org/rates.pdf",
  retrieved_at: "2026-12-24T06:15:57.860Z",
});

// Answers as the data API's private side does, and fails for anything it doesn't hold.
const env = {
  DATA: {
    async fetch(address) {
      const url = new URL(address);
      const answer = (body) => new Response(JSON.stringify(body));
      const [, , kind, id] = url.pathname.split("/");
      if (kind === "indicators" && INDICATORS[id])
        return answer({
          indicator: { id, title: id, unit: "unit" },
          data: INDICATORS[id],
        });
      if (kind === "topics" && TOPICS[id]) return answer({ data: TOPICS[id] });
      if (url.pathname === "/v1/rates/latest")
        return answer({
          data: [
            rate("2026-12-26", "ZWG", 99, "er-api"),
            rate("2026-12-24", "ZWG", 26.3563),
            rate("2026-12-24", "EUR", 0.93576),
          ],
        });
      if (kind === "rates")
        return answer({
          data: [
            rate("2025-12-19", "ZWG", 26.1),
            rate("2025-12-29", "ZWG", 26.0108),
            rate("2026-12-23", "ZWG", 26.36),
            rate("2026-12-24", "ZWG", 26.3563),
          ],
        });
      return new Response("{}", { status: 503 });
    },
  },
};
const noWeather = () => Promise.reject(new Error("no weather"));
const template = `<head><meta name="description" content="${MARK.description}">${MARK.jsonLd}</head><h1>Page</h1>${MARK.summary}<p id="fetched">Loading live data…</p><ol id="events"></ol>${MARK.figures}`;
const build = async (slug) => {
  const page = pageFor("/" + slug);
  const figures = await loadFigures(env, slug, noWeather);
  const html = fillPage(template, page, figures);
  const ld = JSON.parse(
    /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1],
  );
  return { html, graph: ld["@graph"], figures };
};

beforeAll(() => {
  vi.useFakeTimers({ now: new Date("2026-12-26T12:00:00Z"), toFake: ["Date"] });
});
afterAll(() => {
  vi.useRealTimers();
});

describe("Zim Economy pages without JavaScript", () => {
  it("fills every marker on every page, whatever is missing", async () => {
    for (const page of PAGES) {
      const { html } = await build(page.slug);
      for (const mark of Object.values(MARK)) expect(html).not.toContain(mark);
      expect(html).not.toMatch(/undefined|NaN|\[object/);
    }
  });

  it("gives the Reserve Bank's rate with its date, and no other source's", async () => {
    const { html, graph } = await build("exchange-rates");
    expect(html).toContain("ZiG 26.36 per US dollar on 24 December 2026");
    expect(html).toContain("on 19 December 2025, the rate was ZiG 26.10");
    expect(html).toContain("0.9358");
    expect(html).not.toContain("99.00");
    expect(html).not.toContain("Loading live data");
    const data = graph.filter((g) => g["@type"] === "Dataset");
    expect(data[0].creator.name).toBe("Reserve Bank of Zimbabwe");
    expect(data[0].distribution).toBeUndefined();
  });

  it("never gives a forecast as the latest figure", async () => {
    const { html } = await build("budget");
    expect(html).toContain("38.0% of GDP in 2025");
    expect(html).toContain("forecasts 33.5% for 2026");
    expect(html).not.toContain("2031");
    const growth = await build("growth");
    expect(growth.html).toContain("2026 (forecast)");
    expect(growth.html).not.toContain("2031");
  });

  it("says when a figure is old", async () => {
    const { html } = await build("mining");
    expect(html).toContain("<td>37.4 tonnes</td><td>2022</td>");
  });

  it("compares the neighbours in a year that has all five", async () => {
    const { html } = await build("neighbours");
    expect(html).toContain("8.3% in 2025, against 0.9% in South Africa");
  });

  it("falls back to the page's own words when nothing can be read", () => {
    const page = pageFor("/exchange-rates");
    const html = fillPage(template, page, null);
    expect(html).toContain(page.description);
    expect(html).toContain("Loading live data…");
    expect(words("exchange-rates", null)).toBeNull();
  });

  it("marks a page whose figures partly failed as incomplete", async () => {
    expect((await build("farming")).figures.complete).toBe(false);
    expect((await build("exchange-rates")).figures.complete).toBe(false);
    expect((await build("mining")).figures.complete).toBe(true);
  });
});

describe("Zim Economy downloads", () => {
  it("offers files only from publishers that allow it", async () => {
    const { graph } = await build("growth");
    for (const g of graph.filter((x) => x.distribution))
      expect(["World Bank", "US Geological Survey"]).toContain(g.creator.name);
    for (const id of Object.keys(OPEN_FILES))
      expect(csvPath(id)).toMatch(
        id.startsWith("mining_") && id !== "mining_export_share"
          ? /country=ZWE&format=csv$/
          : /&source=wb&format=csv$/,
      );
    expect(Object.keys(PUBLISHERS).filter((id) => PUBLISHERS[id].open)).toEqual(
      ["wb", "usgs"],
    );
  });

  it("has no file for anything else", () => {
    for (const id of ["fuel_petrol_usd", "pdl_tcpl", "constructor", "rates"])
      expect(csvPath(id)).toBeNull();
  });
});

describe("Zim Economy for search engines and AI tools", () => {
  it("keeps every standing description short enough to show whole", () => {
    for (const p of PAGES) expect(p.description.length).toBeLessThan(200);
  });

  it("dates only the pages whose date is known", () => {
    const xml = sitemap({ "exchange-rates": "2026-12-24" });
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
    expect(xml.match(/<loc>/g)).toHaveLength(PAGES.length);
  });

  it("puts the latest figures and the open files in llms.txt", async () => {
    const text = llms(await loadFigures(env, "", noWeather));
    expect(text).toContain("ZiG 26.36 per US dollar on 24 December 2026");
    expect(text).toContain("/data/gdp_growth.csv");
    expect(llms(null)).toContain("## Downloads");
  });
});
