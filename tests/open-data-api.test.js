import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import {
  OPEN_INDICATORS,
  OPEN_SOURCES,
  OPEN_SPEC,
} from "../apps/api/src/open.js";
import { SOURCES } from "../apps/api/src/catalog.js";

// The public version of the data API may hold only what its publishers let anyone pass on.
describe("the public version of the data API", () => {
  it("holds only the World Bank and the US Geological Survey", () => {
    expect(OPEN_SOURCES).toEqual(["wb", "usgs"]);
    const licences = SOURCES.filter((s) => OPEN_SOURCES.includes(s.id)).map(
      (s) => s.licence,
    );
    expect(licences.length).toBe(2);
    expect(licences.join(" ")).toMatch(/CC BY 4\.0/);
    expect(licences.join(" ")).toMatch(/public domain/i);
  });

  it("offers four read-only addresses and no exchange rates, trade or training data", () => {
    expect(Object.keys(OPEN_SPEC.paths)).toEqual([
      "/v1/indicators",
      "/v1/indicators/{id}",
      "/v1/events",
      "/v1/sources",
    ]);
    for (const item of Object.values(OPEN_SPEC.paths))
      expect(Object.keys(item)).toEqual(["get"]);
  });

  it("names no publisher or key it doesn't have", () => {
    expect(JSON.stringify(OPEN_SPEC.paths)).not.toMatch(
      /IMF|Reserve Bank|ZIMSTAT|ZERA|TIMB|forecasts/,
    );
    expect(Object.keys(OPEN_SPEC.components.securitySchemes)).not.toContain(
      "apiKey",
    );
  });

  it("lists only indicators that an open source feeds", () => {
    const ids =
      OPEN_SPEC.paths["/v1/indicators/{id}"].get.parameters[0].schema.enum;
    expect(ids).toEqual(OPEN_INDICATORS.map((i) => i.id));
    expect(ids).toContain("gdp_growth");
    expect(ids).not.toContain("cpi_zwg_yoy");
  });

  it("names every measure on its guide page, and nothing it can't answer", () => {
    const guide = readFileSync(
      new URL("../apps/api/src/docs.html", import.meta.url),
      "utf8",
    );
    const ids = OPEN_INDICATORS.map((i) => i.id);
    for (const id of ids) expect(guide).toContain(`<code>${id}</code>`);
    expect(ids).not.toContain("government_debt");
    expect(new Set(ids).size).toBe(33);
  });
});
