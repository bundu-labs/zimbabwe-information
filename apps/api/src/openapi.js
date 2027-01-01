// The OpenAPI 3.1 description of the API. The Worker validates every request
// against it (paths, parameters, types, enums, ranges), serves it at
// /openapi.json and builds /docs from it. Upload the same file to API Shield.
import { INDICATORS, COUNTRIES, CURRENCIES, TOPICS } from "./catalog.js";

// Shared pieces, reused by the private spec in openapi-private.js.

export const INDICATOR_IDS = INDICATORS.map((i) => i.id);
export const COUNTRY_LIST = `^(${Object.keys(COUNTRIES).join("|")})(,(${Object.keys(COUNTRIES).join("|")})){0,4}$`;
export const year = (description) => ({
  type: "integer",
  minimum: 1960,
  maximum: 2035,
  description,
});
export const date = (description) => ({
  type: "string",
  pattern: "^\\d{4}-\\d{2}-\\d{2}$",
  description,
});

const ERROR = { $ref: "#/components/responses/Error" };
const TOO_MANY = { $ref: "#/components/responses/TooManyRequests" };
const NOT_MODIFIED = {
  description: "Not modified: the ETag in If-None-Match still matches.",
};
export const ok = (schema, description, csv = false) => ({
  description,
  headers: {
    ETag: {
      schema: { type: "string" },
      description:
        "Send it back in If-None-Match to get a 304 when nothing changed.",
    },
    "Cache-Control": { schema: { type: "string" } },
  },
  content: {
    "application/json": { schema },
    ...(csv ? { "text/csv": { schema: { type: "string" } } } : {}),
  },
});
export const std = (success) => ({
  200: success,
  304: NOT_MODIFIED,
  400: ERROR,
  404: ERROR,
  429: TOO_MANY,
  503: ERROR,
});

export const SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Zimbabwe data API",
    version: "1.0.0",
    summary:
      "Open economic data on Zimbabwe and its neighbours, with the source of every value.",
    description:
      "Yearly and monthly series from the World Bank, the IMF and ZIMSTAT, the Reserve Bank of Zimbabwe's " +
      "official daily exchange rates since the ZiG's launch in April 2024, and the turning points that explain them. Every value names its source, the source's own code for the " +
      "series, where it came from, its licence and when it was retrieved. Free and open, with no key, " +
      "limited to 120 requests a minute per address. Part of Zimbabwe Travel Information (travel-info.co.zw), " +
      "built by Nyuchi Web Services.",
    contact: {
      name: "Zimbabwe Travel Information",
      url: "https://www.travel-info.co.zw/contact",
    },
    license: {
      name: "Each value carries its source's licence",
      url: "https://api.travel-info.co.zw/v1/sources",
    },
  },
  servers: [{ url: "https://api.travel-info.co.zw" }],
  // Keys aren't required yet. When paid tiers arrive, callers will send X-API-Key; the scheme is
  // described now so clients can prepare, and it's optional on every operation (the empty {}).
  security: [{}, { apiKey: [] }],
  tags: [
    { name: "Data", description: "Series, rates and turning points" },
    {
      name: "About",
      description: "Sources, freshness, usage and bulk downloads",
    },
  ],
  paths: {
    "/v1/indicators": {
      get: {
        tags: ["Data"],
        operationId: "listIndicators",
        summary:
          "List indicators, with the sources, countries and years each one covers",
        responses: std(
          ok({ $ref: "#/components/schemas/IndicatorList" }, "The indicators"),
        ),
      },
    },
    "/v1/indicators/{id}": {
      get: {
        tags: ["Data"],
        operationId: "getIndicator",
        summary:
          "Values of one indicator, with source and retrieval date on each",
        description:
          "Use format=csv for a spreadsheet. Every row carries its source and licence; check /v1/sources before reuse.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", enum: INDICATOR_IDS },
          },
          {
            name: "country",
            in: "query",
            schema: { type: "string", pattern: COUNTRY_LIST, default: "ZWE" },
            description: "ISO 3166-1 alpha-3 codes, comma-separated",
          },
          {
            name: "source",
            in: "query",
            schema: { type: "string", enum: ["wb", "imf", "zimstat"] },
          },
          { name: "from", in: "query", schema: year("First year") },
          { name: "to", in: "query", schema: year("Last year") },
          {
            name: "forecasts",
            in: "query",
            schema: { type: "boolean", default: true },
            description: "Include IMF forecast years",
          },
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(
          ok({ $ref: "#/components/schemas/Observations" }, "The values", true),
        ),
      },
    },
    "/v1/rates": {
      get: {
        tags: ["Data"],
        operationId: "getRates",
        summary:
          "Official daily exchange rates from the Reserve Bank of Zimbabwe, per US dollar",
        description:
          "One row per working day since 8 April 2024: the interbank bid, ask and mid rate. per_usd is the mid rate. " +
          "The other currencies are the Bank's own quotes from the same daily sheet.",
        parameters: [
          {
            name: "currency",
            in: "query",
            schema: { type: "string", enum: CURRENCIES, default: "ZWG" },
          },
          { name: "from", in: "query", schema: date("First day, YYYY-MM-DD") },
          { name: "to", in: "query", schema: date("Last day, YYYY-MM-DD") },
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(
          ok({ $ref: "#/components/schemas/Rates" }, "The rates", true),
        ),
      },
    },
    "/v1/rates/latest": {
      get: {
        tags: ["Data"],
        operationId: "getLatestRates",
        summary:
          "The Reserve Bank's newest official rate for each currency, per US dollar",
        responses: std(
          ok({ $ref: "#/components/schemas/Rates" }, "The newest rates"),
        ),
      },
    },
    "/v1/topics/{topic}": {
      get: {
        tags: ["Data"],
        operationId: "getTopic",
        summary:
          "Every series in one topic for Zimbabwe, each with its history, latest value and sources",
        parameters: [
          {
            name: "topic",
            in: "path",
            required: true,
            schema: { type: "string", enum: TOPICS },
          },
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(ok({ type: "object" }, "The topic's series", true)),
      },
    },
    "/v1/mining": {
      get: {
        tags: ["Data"],
        operationId: "getMining",
        summary:
          "What Zimbabwe mines, year by year: gold, platinum-group metals, chrome, nickel, diamonds, lithium and coal",
        description:
          "Production volumes from the USGS Minerals Yearbook, and the share of ores and metals in merchandise exports from the World Bank. " +
          "Each series also has its own /v1/indicators/{id} entry.",
        parameters: [
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(ok({ type: "object" }, "The mining series", true)),
      },
    },
    "/v1/trade/partners": {
      get: {
        tags: ["Data"],
        operationId: "listTradePartners",
        summary:
          "Zimbabwe's biggest trading partners in a year, by exports plus imports",
        description:
          "From the IMF's International Trade in Goods by partner country. Values are US dollars. " +
          "Without a year, the latest year with import figures.",
        parameters: [
          {
            name: "year",
            in: "query",
            schema: { type: "integer", minimum: 2010, maximum: 2035 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 50, default: 10 },
          },
        ],
        responses: std(ok({ type: "object" }, "The partners, ranked")),
      },
    },
    "/v1/trade": {
      get: {
        tags: ["Data"],
        operationId: "getTrade",
        summary:
          "Exports, imports and the trade balance with one or more partner countries, year by year",
        description:
          "partner takes ISO 3166 alpha-3 codes, comma-separated (up to 12), such as ZAF,ARE,CHN. " +
          "From the IMF's International Trade in Goods by partner country, since 2010.",
        parameters: [
          {
            name: "partner",
            in: "query",
            required: true,
            schema: {
              type: "string",
              pattern: "^[A-Z]{3}(,[A-Z]{3}){0,11}$",
              examples: ["ZAF,ARE,CHN"],
            },
          },
          {
            name: "from",
            in: "query",
            schema: { type: "integer", minimum: 2010, maximum: 2035 },
          },
          {
            name: "to",
            in: "query",
            schema: { type: "integer", minimum: 2010, maximum: 2035 },
          },
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(ok({ type: "object" }, "The trade figures", true)),
      },
    },
    "/v1/provinces": {
      get: {
        tags: ["Data"],
        operationId: "listProvinces",
        summary:
          "Zimbabwe's ten provinces: people in 2012 and 2022, area, and the share of people who are poor",
        description:
          "One row for each province and measure. People and poverty are ZIMSTAT's, from the 2022 census and the 2021 " +
          "Poverty Atlas (which uses a 2017 survey); areas are worked out from the geoBoundaries outlines.",
        parameters: [
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(ok({ type: "object" }, "The provinces", true)),
      },
    },
    "/v1/china-finance": {
      get: {
        tags: ["Data"],
        operationId: "getChinaFinance",
        summary:
          "What China committed to Zimbabwe from 2000 to 2023: the total, loans, grants and the biggest lenders",
        description:
          "From AidData's Global Chinese Development Finance Dataset 3.0, in constant 2023 US dollars.",
        parameters: [
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"], default: "json" },
          },
        ],
        responses: std(ok({ type: "object" }, "The commitments", true)),
      },
    },
    "/v1/events": {
      get: {
        tags: ["Data"],
        operationId: "listEvents",
        summary:
          "Turning points in Zimbabwe's economy, each with a source for its date",
        responses: std(
          ok({ $ref: "#/components/schemas/Events" }, "The turning points"),
        ),
      },
    },
    "/v1/sources": {
      get: {
        tags: ["About"],
        operationId: "listSources",
        summary:
          "Every source, with its licence and the attribution it asks for",
        responses: std(
          ok({ $ref: "#/components/schemas/Sources" }, "The sources"),
        ),
      },
    },
    "/v1/releases": {
      get: {
        tags: ["About"],
        operationId: "listReleases",
        summary:
          "Whether ZIMSTAT has published newer releases than the figures held here",
        responses: std(ok({ type: "object" }, "Release checks")),
      },
    },
    "/v1/status": {
      get: {
        tags: ["About"],
        operationId: "getStatus",
        summary: "When each scheduled load last ran and whether it worked",
        responses: std(ok({ type: "object" }, "Load status")),
      },
    },
    "/v1/stats": {
      get: {
        tags: ["About"],
        operationId: "getStats",
        summary:
          "Call totals per endpoint and referring site over the last 30 days. No personal data.",
        parameters: [
          {
            name: "days",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 90, default: 30 },
          },
        ],
        responses: std(ok({ type: "object" }, "Usage totals")),
      },
    },
  },
  components: {
    securitySchemes: {
      apiKey: {
        type: "apiKey",
        in: "header",
        name: "X-API-Key",
        description: "Not required yet. Reserved for future paid tiers.",
      },
    },
    responses: {
      Error: {
        description:
          "Something was wrong with the request, or the data isn't available",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
      TooManyRequests: {
        description: "More than 120 requests in a minute from one address",
        headers: {
          "Retry-After": {
            schema: { type: "integer" },
            description: "Seconds to wait",
          },
        },
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/Error" },
          },
        },
      },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: { error: { type: "string" }, detail: { type: "string" } },
      },
      Source: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          publisher: { type: "string" },
          url: { type: "string" },
          licence: { type: "string" },
          licence_url: { type: ["string", "null"] },
          attribution: { type: ["string", "null"] },
          note: { type: ["string", "null"] },
        },
      },
      Sources: {
        type: "object",
        properties: {
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/Source" },
          },
        },
      },
      Observation: {
        type: "object",
        properties: {
          country: { type: "string" },
          source: { type: "string" },
          period: { type: "string" },
          year: { type: "integer" },
          value: { type: "number" },
          forecast: { type: "boolean" },
          source_code: { type: ["string", "null"] },
          source_url: { type: ["string", "null"] },
          retrieved_at: { type: "string", format: "date-time" },
        },
      },
      Observations: {
        type: "object",
        properties: {
          indicator: { type: "object" },
          data: {
            type: "array",
            items: { $ref: "#/components/schemas/Observation" },
          },
          sources: {
            type: "object",
            additionalProperties: { $ref: "#/components/schemas/Source" },
          },
          meta: { type: "object" },
        },
      },
      IndicatorList: {
        type: "object",
        properties: { data: { type: "array", items: { type: "object" } } },
      },
      Rate: {
        type: "object",
        properties: {
          date: { type: "string" },
          currency: { type: "string" },
          per_usd: {
            type: "number",
            description: "Mid rate, units of the currency per US dollar",
          },
          bid: { type: ["number", "null"] },
          ask: { type: ["number", "null"] },
          source: { type: "string" },
          source_url: { type: ["string", "null"] },
          retrieved_at: { type: "string" },
        },
      },
      Rates: {
        type: "object",
        properties: {
          data: { type: "array", items: { $ref: "#/components/schemas/Rate" } },
          sources: { type: "object" },
        },
      },
      Events: {
        type: "object",
        properties: { data: { type: "array", items: { type: "object" } } },
      },
    },
  },
};
