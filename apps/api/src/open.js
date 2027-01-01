// The public version of the API: what an outsider may have once PUBLIC_ACCESS is "open".
// It holds every source whose own terms, or the law, let us pass its figures on, each with the
// credit and the conditions it asks for (the licence and attribution fields in catalog.js, which
// travel on every CSV row and under "sources" in every JSON answer).
//
// Read at each publisher's own pages on 1 January 2027 (the World Bank's on 26 December 2026):
//   World Bank     every series used here is marked CC BY 4.0 in the Bank's own metadata
//   USGS           US government work, in the public domain; the Survey asks for credit
//   IMF            "You may download, extract, copy, create derivative works, publish, distribute,
//                  and use Data": with the source and a link, unaltered, passing these terms on to
//                  users. Commercial reuse and training a language model need the IMF's permission
//   AidData        Open Data Commons Attribution License
//   geoBoundaries  CC BY 4.0 or ODbL, with credit; only areas worked out from it are here
//   Reserve Bank   its disclaimer sets no limit on reuse, and no licence is published
//   ZIMSTAT        says its material is its copyright, and publishes no limit on quoting figures
//   TIMB           a copyright line, no terms
//   Zambezi River  a copyright line, no terms
//     Authority
// The last four publish no open licence. Their figures are facts, and "facts or figures" are not
// eligible for copyright in Zimbabwe: Copyright and Neighbouring Rights Act [Chapter 26:05],
// section 10(5)(a). Only the figures are here, never their documents, tables or wording.
//
// Not here:
//   ZERA (fuel prices)  its terms of use: "You may not sell, reproduce, distribute, modify,
//                       display ... any ZERA's material in any way for any public or commercial
//                       purpose". It opens when ZERA gives permission
//   ExchangeRate-API    its terms bar redistribution and any API that gives out its rates. The
//                       Reserve Bank's daily sheet covers the same eight currencies
import { INDICATORS, SOURCES, TOPICS } from "./catalog.js";
import { SPEC } from "./openapi.js";

export const OPEN_SOURCES = [
  "wb",
  "usgs",
  "imf",
  "imf-imts",
  "rbz",
  "rbz-stats",
  "zimstat",
  "zimstat-pdl",
  "timb",
  "zra",
  "aiddata",
  "geoboundaries",
];

const isOpen = (i) => i.series.some((s) => OPEN_SOURCES.includes(s.source));
export const OPEN_INDICATORS = INDICATORS.filter(isOpen);

// The sources as the public version shows them, from this file and not the database, so an answer
// never carries terms from before a deploy. The training fields are Nyuchi's own and stay out.
export const OPEN_SOURCE_LIST = SOURCES.filter((s) =>
  OPEN_SOURCES.includes(s.id),
).map(
  ({
    id,
    name,
    publisher,
    url,
    licence,
    licence_url,
    attribution,
    note,
    last_reviewed: terms_read,
  }) => ({
    id,
    name,
    publisher,
    url,
    licence,
    licence_url,
    attribution,
    note,
    terms_read,
  }),
);

const { apiKey: _key, ...securitySchemes } = SPEC.components.securitySchemes;
const only = (path) => structuredClone(SPEC.paths[path]);

function openIndicator() {
  const item = only("/v1/indicators/{id}");
  item.get.description =
    "Use format=csv for a spreadsheet. Every row carries its source, licence and the credit it asks for.";
  for (const p of item.get.parameters) {
    if (p.name === "id") p.schema.enum = OPEN_INDICATORS.map((i) => i.id);
    if (p.name === "source")
      p.schema.enum = OPEN_SOURCES.filter((id) =>
        OPEN_INDICATORS.some((i) => i.series.some((s) => s.source === id)),
      );
  }
  return item;
}
function openTopic() {
  const item = only("/v1/topics/{topic}");
  item.get.parameters.find((p) => p.name === "topic").schema.enum =
    TOPICS.filter((t) => OPEN_INDICATORS.some((i) => i.group === t));
  return item;
}

const schemas = structuredClone(SPEC.components.schemas);
schemas.Source.properties.terms_read = {
  type: "string",
  description: "The day we last read this publisher's terms",
};

// The contract of the public version: the same answers as SPEC, without the paths about the
// service itself (load status, release checks, call totals).
export const OPEN_SPEC = {
  ...SPEC,
  info: {
    ...SPEC.info,
    version: "1.1.0",
    summary:
      "Open economic data on Zimbabwe and its neighbours, with the source of every value.",
    description:
      "Zimbabwe's economy from the World Bank, the IMF, ZIMSTAT, the Reserve Bank of Zimbabwe, the US Geological " +
      "Survey, TIMB, the Zambezi River Authority and AidData: growth and prices, the Reserve Bank's daily exchange " +
      "rates since April 2024, interest rates and money supply, public money, trade with each partner country, mining, " +
      "farming, tourism, poverty lines, Lake Kariba's level and the provinces, with South Africa, Zambia, Botswana and " +
      "Mozambique beside it for the main measures. Every value names its source, licence and the day it was read. " +
      "Free, with no key, up to 120 requests a minute from one address. Part of Zimbabwe Travel Information " +
      "(travel-info.co.zw), built by Nyuchi Web Services.",
    termsOfService: "https://api.travel-info.co.zw/terms",
    license: {
      name: "Each value carries its publisher's licence and conditions",
      url: "https://api.travel-info.co.zw/v1/sources",
    },
  },
  security: [],
  paths: {
    "/v1/indicators": only("/v1/indicators"),
    "/v1/indicators/{id}": openIndicator(),
    "/v1/topics/{topic}": openTopic(),
    "/v1/rates": only("/v1/rates"),
    "/v1/rates/latest": only("/v1/rates/latest"),
    "/v1/trade/partners": only("/v1/trade/partners"),
    "/v1/trade": only("/v1/trade"),
    "/v1/provinces": only("/v1/provinces"),
    "/v1/china-finance": only("/v1/china-finance"),
    "/v1/events": only("/v1/events"),
    "/v1/sources": only("/v1/sources"),
  },
  components: { ...SPEC.components, schemas, securitySchemes },
};
