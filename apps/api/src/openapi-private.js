// The private side, for Nyuchi's own services (Shamwari among them). It is never in the public
// spec. Reach it from another Worker through a service binding to the "Internal" entrypoint, or
// from outside Cloudflare at /internal/v1/... through Cloudflare Access with a service token.
// The public operations are reachable through the binding too, without the public rate limit.
import { CURRENCIES } from "./catalog.js";
import { SPEC, date, ok, std } from "./openapi.js";

export const PRIVATE_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "Zimbabwe data API, private side",
    version: "1.0.0",
    description:
      "For Nyuchi's own services, Shamwari among them. Adds the ExchangeRate-API snapshots (their terms don't allow " +
      "re-serving them publicly), the raw tables, the training switch and the nightly bulk files. Every row carries " +
      "its source, licence and allow_training, read from the database at the time of the call; /v1/exports/training/ " +
      "holds only rows whose flag is on. Through the service binding there is no rate limit.",
  },
  servers: [
    {
      url: "https://api.travel-info.co.zw/internal",
      description: "Through Cloudflare Access, with a service token",
    },
    {
      url: "https://zimbabwe-data-api.internal",
      description:
        "Service binding to the Internal entrypoint (any host works)",
    },
  ],
  security: [{ accessServiceToken: [] }],
  paths: {
    "/v1/rates": {
      get: {
        tags: ["Data"],
        operationId: "getRatesPrivate",
        summary:
          "Daily rates from the Reserve Bank (since April 2024) and ExchangeRate-API (since 13 December 2026)",
        parameters: [
          {
            name: "currency",
            in: "query",
            schema: { type: "string", enum: CURRENCIES, default: "ZWG" },
          },
          {
            name: "source",
            in: "query",
            schema: { type: "string", enum: ["rbz", "er-api"] },
            description: "Leave out for both",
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
        operationId: "getLatestRatesPrivate",
        summary: "The newest rate for each currency from each source",
        responses: std(
          ok({ $ref: "#/components/schemas/Rates" }, "The newest rates"),
        ),
      },
    },
    "/v1/training": {
      get: {
        tags: ["About"],
        operationId: "getTraining",
        summary:
          "The training switch as it stands: each source's flag, the per-series exceptions and the flag in force per series",
        responses: std(ok({ type: "object" }, "The flags")),
      },
    },
    "/v1/exports": {
      get: {
        tags: ["About"],
        operationId: "listExports",
        summary:
          "The nightly bulk files (CSV and JSON Lines) and their manifest, with each source's licence and training flag",
        responses: std(ok({ type: "object" }, "The manifest")),
      },
    },
    "/v1/exports/{file}": {
      get: {
        tags: ["About"],
        operationId: "getExport",
        summary: "Download one bulk file",
        parameters: [
          {
            name: "file",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern: "^[a-z0-9_]+\\.(csv|jsonl|json)$",
            },
          },
        ],
        responses: std({
          description: "The file",
          content: {
            "text/csv": { schema: { type: "string" } },
            "application/x-ndjson": { schema: { type: "string" } },
            "application/json": { schema: { type: "object" } },
          },
        }),
      },
    },
    "/v1/exports/training/{file}": {
      get: {
        tags: ["About"],
        operationId: "getTrainingExport",
        summary:
          "Download one file of the training set: only rows whose allow_training flag was on at export time",
        parameters: [
          {
            name: "file",
            in: "path",
            required: true,
            schema: {
              type: "string",
              pattern:
                "^(observations|fx_rates|weather_daily|trade_partners)\\.(csv|jsonl)$",
            },
          },
        ],
        responses: std({
          description: "The file",
          content: {
            "text/csv": { schema: { type: "string" } },
            "application/x-ndjson": { schema: { type: "string" } },
          },
        }),
      },
    },
    "/v1/raw/{table}": {
      get: {
        operationId: "rawTable",
        summary:
          "Page through a whole table, each row with its licence and allow_training flag",
        parameters: [
          {
            name: "table",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: [
                "observations",
                "fx_rates",
                "weather_daily",
                "trade_partners",
                "loads",
              ],
            },
          },
          {
            name: "training",
            in: "query",
            schema: { type: "boolean", default: false },
            description: "Only rows whose allow_training flag is on",
          },
          {
            name: "limit",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 5000,
              default: 1000,
            },
          },
          {
            name: "offset",
            in: "query",
            schema: {
              type: "integer",
              minimum: 0,
              maximum: 10000000,
              default: 0,
            },
          },
        ],
        responses: std(ok({ type: "object" }, "One page of rows")),
      },
    },
  },
  components: {
    ...SPEC.components,
    securitySchemes: {
      accessServiceToken: {
        type: "apiKey",
        in: "header",
        name: "CF-Access-Client-Id",
        description:
          "Cloudflare Access service token: send CF-Access-Client-Id and CF-Access-Client-Secret. Not needed through the service binding.",
      },
    },
  },
};
