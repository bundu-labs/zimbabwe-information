import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  OPEN_INDICATORS,
  OPEN_SOURCES,
  OPEN_SOURCE_LIST,
  OPEN_SPEC,
} from "../apps/api/src/open.js";
import {
  INDICATORS,
  PUBLIC_RATE_SOURCES,
  SOURCES,
} from "../apps/api/src/catalog.js";
import { CHINA_FINANCE_ROWS, PROVINCE_ROWS } from "../apps/api/src/datasets.js";
import { CHINA_FINANCE, PROVINCES } from "../apps/economy/src/datasets.js";

const page = (name) =>
  readFileSync(new URL(`../apps/api/src/${name}`, import.meta.url), "utf8");

// The public version of the data API holds every source but the two whose terms forbid it.
describe("the public version of the data API", () => {
  it("leaves out the sources whose terms bar passing their figures on", () => {
    expect(OPEN_SOURCES).not.toContain("zera");
    expect(OPEN_SOURCES).not.toContain("er-api");
    expect(PUBLIC_RATE_SOURCES).toEqual(["rbz"]);
    const closed = SOURCES.map((s) => s.id).filter(
      (id) => !OPEN_SOURCES.includes(id),
    );
    expect(closed.sort()).toEqual(["er-api", "mukoko-weather", "zera"]);
    expect(JSON.stringify(OPEN_SPEC)).not.toMatch(
      /fuel_|ZERA|er-api|ExchangeRate/,
    );
  });

  it("gives every source a licence or conditions, a credit and the day its terms were read", () => {
    expect(OPEN_SOURCE_LIST.map((s) => s.id).sort()).toEqual(
      [...OPEN_SOURCES].sort(),
    );
    for (const s of OPEN_SOURCE_LIST) {
      expect(s.licence, s.id).toMatch(/\w/);
      expect(s.licence, s.id).not.toMatch(/not stated/i);
      expect(s.attribution, s.id).toMatch(/\w/);
      expect(s.terms_read, s.id).toMatch(/^202\d-\d\d-\d\d$/);
      expect(JSON.stringify(s), s.id).not.toMatch(/training_note|allow_/);
    }
  });

  it("passes the IMF's conditions on, as its terms ask", () => {
    for (const s of OPEN_SOURCE_LIST.filter((s) => s.id.startsWith("imf"))) {
      expect(s.attribution).toMatch(
        /^Source: International Monetary Fund, .+, https:\/\//,
      );
      expect(s.licence).toMatch(/commercial/);
      expect(s.licence).toMatch(/copyright@imf\.org/);
    }
    expect(page("terms.html")).toMatch(/copyright@imf\.org/);
  });

  it("offers only read-only data addresses, and nothing about training or the service", () => {
    expect(Object.keys(OPEN_SPEC.paths)).toEqual([
      "/v1/indicators",
      "/v1/indicators/{id}",
      "/v1/topics/{topic}",
      "/v1/rates",
      "/v1/rates/latest",
      "/v1/trade/partners",
      "/v1/trade",
      "/v1/provinces",
      "/v1/china-finance",
      "/v1/events",
      "/v1/sources",
    ]);
    for (const item of Object.values(OPEN_SPEC.paths))
      expect(Object.keys(item)).toEqual(["get"]);
    expect(Object.keys(OPEN_SPEC.components.securitySchemes)).not.toContain(
      "apiKey",
    );
  });

  it("lists every measure but fuel prices", () => {
    const ids =
      OPEN_SPEC.paths["/v1/indicators/{id}"].get.parameters[0].schema.enum;
    expect(ids).toEqual(OPEN_INDICATORS.map((i) => i.id));
    expect(
      INDICATORS.map((i) => i.id).filter((id) => !ids.includes(id)),
    ).toEqual([
      "fuel_petrol_usd",
      "fuel_diesel_usd",
      "fuel_lpg_usd",
      "fuel_petrol_zwg",
      "fuel_diesel_zwg",
    ]);
  });

  it("names every measure and address on its guide page", () => {
    const guide = page("docs.html");
    for (const { id } of OPEN_INDICATORS)
      expect(guide).toContain(`<code>${id}</code>`);
    for (const path of Object.keys(OPEN_SPEC.paths))
      expect(guide).toContain(path.replace("{id}", "{name}"));
  });

  it("holds the same provinces and Chinese finance as the dashboard", () => {
    const of = (province, measure, period) =>
      PROVINCE_ROWS.find(
        (r) =>
          r.province === province &&
          r.measure === measure &&
          r.period === period,
      ).value;
    expect(PROVINCE_ROWS).toHaveLength(50);
    for (const [name, p] of Object.entries(PROVINCES)) {
      expect(of(name, "population", "2012")).toBe(p.pop2012);
      expect(of(name, "population", "2022")).toBe(p.pop2022);
      expect(of(name, "area", "2022")).toBe(p.areaKm2);
      expect(of(name, "poor", "2017")).toBe(p.poor);
      expect(of(name, "extremely_poor", "2017")).toBe(p.extreme);
    }
    const china = Object.fromEntries(
      CHINA_FINANCE_ROWS.map((r) => [r.measure, r.value]),
    );
    expect(china.total).toBe(CHINA_FINANCE.totalUsdBn * 1e9);
    expect(china.loans).toBe(CHINA_FINANCE.loansUsdBn * 1e9);
    expect(china.grants).toBe(CHINA_FINANCE.grantsUsdM * 1e6);
    expect(china.projects).toBe(CHINA_FINANCE.projects);
    for (const r of [...PROVINCE_ROWS, ...CHINA_FINANCE_ROWS])
      expect(OPEN_SOURCES).toContain(r.source);
  });
});
