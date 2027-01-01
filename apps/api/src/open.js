// The small public version of the API: what an outsider may have once PUBLIC_ACCESS is "open".
// It holds only series whose publisher lets anyone pass them on, commercial use included, so
// nobody who uses it has to ask a third party first. Everything else stays on the private side.
//
// Terms read at each publisher's own pages on 26 December 2026:
//   World Bank  every series used here is marked CC BY 4.0 in the Bank's own metadata
//   USGS        US government work, in the public domain; the Survey asks for credit
import { INDICATORS } from "./catalog.js";
import { SPEC } from "./openapi.js";

export const OPEN_SOURCES = ["wb", "usgs"];

// The World Bank has no debt figures for Zimbabwe, and tourism_arrivals repeats tourist_arrivals.
const LEFT_OUT = ["government_debt", "tourism_arrivals"];

export const OPEN_INDICATORS = INDICATORS.filter(
  (i) =>
    !LEFT_OUT.includes(i.id) &&
    i.series.some((s) => OPEN_SOURCES.includes(s.source)),
);

const { apiKey: _key, ...securitySchemes } = SPEC.components.securitySchemes;
const only = (path) => structuredClone(SPEC.paths[path]);

function openIndicator() {
  const item = only("/v1/indicators/{id}");
  item.get.description =
    "Use format=csv for a spreadsheet. Every row carries its source and licence.";
  // No forecasts here: they come from the IMF, whose figures aren't in this version.
  item.get.parameters = item.get.parameters.filter(
    (p) => p.name !== "forecasts",
  );
  for (const p of item.get.parameters) {
    if (p.name === "id") p.schema.enum = OPEN_INDICATORS.map((i) => i.id);
    if (p.name === "source") p.schema.enum = OPEN_SOURCES;
  }
  return item;
}

// The contract of the public version: the same answers as SPEC, from fewer paths and sources.
export const OPEN_SPEC = {
  ...SPEC,
  info: {
    ...SPEC.info,
    summary:
      "Open economic data on Zimbabwe and its neighbours, with the source of every value.",
    description:
      "Yearly figures on Zimbabwe's economy from the World Bank, back to 1960 for many of them, and the country's " +
      "mineral output from the US Geological Survey, with South Africa, Zambia, Botswana and Mozambique beside it for " +
      "the main measures. Every value names its source, licence and the day it was read. Free, with no key, up to 120 " +
      "requests a minute from one address. Part of Zimbabwe Travel Information (travel-info.co.zw), built by Nyuchi " +
      "Web Services.",
    termsOfService: "https://api.travel-info.co.zw/terms",
    license: {
      name: "Each value carries its publisher's licence: CC BY 4.0 (World Bank) or US public domain (USGS)",
      url: "https://api.travel-info.co.zw/v1/sources",
    },
  },
  security: [],
  paths: {
    "/v1/indicators": only("/v1/indicators"),
    "/v1/indicators/{id}": openIndicator(),
    "/v1/events": only("/v1/events"),
    "/v1/sources": only("/v1/sources"),
  },
  components: { ...SPEC.components, securitySchemes },
};
