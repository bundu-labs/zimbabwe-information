# Zimbabwe data API

The Cloudflare Worker behind [api.travel-info.co.zw](https://api.travel-info.co.zw). It holds
Zimbabwe's economic series in D1 and serves them two ways:

- **Public side**, `/v1/...`: open, read-only, no key, 120 requests a minute per address. The
  contract is the OpenAPI 3.1 spec at [/openapi.json](https://api.travel-info.co.zw/openapi.json),
  with docs built from it at [/docs](https://api.travel-info.co.zw/docs). Every request is
  validated against the spec, so unknown parameters get a 400.
- **Private side**, for Nyuchi's own services (Shamwari among them): bulk exports, raw tables, the
  ExchangeRate-API snapshots and the training switch. Its own spec is `src/openapi-private.js`.

Every value carries its source, the source's code for the series, the page it came from, its
licence and when it was retrieved.

## Who can use it

The public version is open. With `PUBLIC_ACCESS = "sites"` in `wrangler.toml`, the public side answers only browser requests from pages on `travel-info.co.zw` and its subdomains, judged by the `Origin` or `Referer` header. Everything else, `/docs` and `/openapi.json` included, gets a 403 and `robots.txt` disallows crawling. This keeps casual use out; it is not a security boundary, since a script can send any `Origin`. Other Workers that bind to the `Internal` entrypoint are not affected.

With `PUBLIC_ACCESS = "open"`, everyone gets the public version in `src/open.js`: every source whose own terms, or the law, let us pass its figures on, with the credit and conditions it asks for. Two sources stay private. ZERA's terms of use bar reproducing or distributing its material (fuel prices), and ExchangeRate-API's bar redistribution (the Reserve Bank's daily sheet covers the same currencies). `src/open.js` holds what each publisher says and the day it was read. The paths about the service itself (`/v1/releases`, `/v1/status`, `/v1/stats`) and `/v1/mining`, which repeats `/v1/topics/mining`, aren't in it.

## Endpoints

| Side    | Path                              | What                                                        |
| ------- | --------------------------------- | ----------------------------------------------------------- |
| Public  | `/v1/indicators`                  | Indicators, with coverage per source, country and years     |
| Public  | `/v1/indicators/{id}`             | One indicator's values; `format=csv` for a spreadsheet      |
| Public  | `/v1/rates`, `/v1/rates/latest`   | Reserve Bank of Zimbabwe official rates since April 2024    |
| Public  | `/v1/topics/{topic}`              | Every Zimbabwe series in one subject                        |
| Public  | `/v1/trade`, `/v1/trade/partners` | Trade with each partner country since 2010                  |
| Public  | `/v1/provinces`                   | People, area and poverty in each province                   |
| Public  | `/v1/china-finance`               | China's commitments to Zimbabwe, 2000 to 2023               |
| Public  | `/v1/events`                      | Turning points, each with a source for its date             |
| Public  | `/v1/sources`                     | Sources, licences and the credit each asks for              |
| Public  | `/v1/releases`                    | Whether ZIMSTAT has published newer releases than held here |
| Public  | `/v1/status`                      | When each scheduled job last ran and whether it worked      |
| Public  | `/v1/stats`                       | Call totals per endpoint and referring site                 |
| Private | `/v1/rates`, `/v1/rates/latest`   | Both rate sources (`source=rbz` or `er-api`)                |
| Private | `/v1/training`                    | The training switch as it stands                            |
| Private | `/v1/exports`                     | The nightly manifest                                        |
| Private | `/v1/exports/{file}`              | One bulk file, every row with its `allow_training` flag     |
| Private | `/v1/exports/training/{file}`     | Only rows whose flag was on at export time                  |
| Private | `/v1/raw/{table}`                 | Page through a table; `training=true` for flagged rows only |

## Reaching the private side

- **From another Worker in the account**: a service binding to the `Internal` entrypoint. No rate
  limit, no token.

  ```toml
  [[services]]
  binding = "ZIMDATA"
  service = "zimbabwe-data-api"
  entrypoint = "Internal"
  ```

  Then `env.ZIMDATA.fetch("https://zimdata/v1/training")`. Any host works.

- **From outside Cloudflare**: `https://api.travel-info.co.zw/internal/v1/...` behind a Cloudflare
  Access application with a service-token policy. Send `CF-Access-Client-Id` and
  `CF-Access-Client-Secret`. The Worker also checks Access's signed token itself, using the
  `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` variables; while they're empty, `/internal/` answers 403.

## The training switch

Each source has `allow_training` (1 = Nyuchi's training jobs may use it, 0 = skip), with the licence,
its URL, the date the terms were last reviewed and a note. The catalog in `src/catalog.js` only sets
the starting value when a source is first added; after that the database holds it, so a flip is never
undone by a deploy or a nightly load. The exports and every private call read it at the moment they
run.

Starting values, from the terms read on 13 December 2026:

| Source               | `allow_training` | Why                                                   |
| -------------------- | ---------------- | ----------------------------------------------------- |
| World Bank (`wb`)    | 1                | CC BY 4.0                                             |
| AidData              | 1                | Reuse allowed with attribution                        |
| mukoko weather       | 1                | Nyuchi's own service; model data CC BY 4.0            |
| IMF                  | 0                | Terms bar LLM training without the IMF's permission   |
| ZIMSTAT              | 0                | No licence published; until Nyuchi asks               |
| Reserve Bank (`rbz`) | 0                | No licence published; until Nyuchi asks               |
| ExchangeRate-API     | 0                | Terms limit use to end purposes; also kept off public |

Flip a whole source (run against the `zimbabwe-data` D1 database):

```sql
UPDATE sources SET allow_training = 1, last_reviewed = date('now'), training_note = 'Permission given by email, 2027-01-10' WHERE id = 'zimstat';
```

Make an exception for one series (an indicator id, `fx_rates` or `weather_daily`):

```sql
INSERT OR REPLACE INTO training_overrides (series, source, allow_training, note) VALUES ('cpi_zwg_yoy', 'zimstat', 1, 'CPI release terms allow reuse');
```

Remove an exception with `DELETE FROM training_overrides WHERE series = '...' AND source = '...';`.
`GET /v1/training` on the private side shows the flag in force for every series.

With Wrangler: `npx wrangler d1 execute zimbabwe-data --remote --command "UPDATE ..."`.

## Scheduled jobs

| Cron          | Job                                                                                |
| ------------- | ---------------------------------------------------------------------------------- |
| `30 1 * * *`  | Full World Bank and IMF history, the ZIMSTAT figures, then the R2 export           |
| `15 * * * *`  | Reserve Bank rates: the last week's missing days, then the archive, 8 days a run   |
| `0 */6 * * *` | ExchangeRate-API snapshot, ZIMSTAT release check, the day's weather in 10 capitals |

The Reserve Bank publishes one PDF a working day. `pdfText` reads the text out of it (the files are
Excel exports with plain text cells) and `parseRbz` reads the USD row: bid, ask and mid in ZWG. The archive back to 8 April 2024 fills in over a few days.

The nightly export writes CSV and JSON Lines to the `zimbabwe-data-exports` R2 bucket, under
`exports/{day}/` and `exports/latest/`, with `training/` copies holding only flagged rows and a
`manifest.json` naming each file's sources, licences and flags.

## Sources read from Fly

TIMB and the IMF can't be read from a Cloudflare Worker: TIMB's server leaves out part of its certificate chain, and api.imf.org turns Cloudflare's network away. The ingestion pipeline on Fly (`mukoko-dev/mukoko-ingestion-pipeline`, job `zimbabwe_data`, every six hours) reads TIMB's home page and the IMF's two trade files and posts each one, unparsed, to `POST /ingest/{source}` here (`timb`, `imf-imts-export`, `imf-imts-import`), with `Authorization: Bearer <INGEST_TOKEN>` and `X-Fetched-At`. This Worker parses it with the same code as its own loads and records a `loads` row named `fly:<source>`, so source, licence and the time it was read stay on every value.

The route answers 404 until the `INGEST_TOKEN` secret is set (`wrangler secret put INGEST_TOKEN`), and the Fly app needs the same value as `ZW_DATA_INGEST_TOKEN` (`fly secrets set ZW_DATA_INGEST_TOKEN=...`). The Worker's own attempts and the dated copies stay as the fallback.

## Limits and caching

- 120 requests a minute per address on the public side (429 with `Retry-After: 60`).
- GET and HEAD only; no request bodies (413); addresses over 2,048 characters get 414; answers that
  take over 10 seconds get 503.
- Answers carry `Cache-Control`, a strong `ETag` and 304s. Edge cache times range from 5 minutes
  (status) to 6 hours (indicators). Nothing is cached until the first full load has worked.
- CORS is open (`*`) for GET, HEAD and OPTIONS.

## Usage tracking

Each public call writes one Workers Analytics Engine data point (`zimbabwe_data_api_usage`):
endpoint, status, cache hit or miss, referring site's hostname, country, latency and a bot or human
flag from the user agent. No IP addresses, full URLs, query strings or user agents are stored. Daily
totals also go to D1 for `/v1/stats`.

## Develop

```sh
npx wrangler d1 migrations apply zimbabwe-data --local
npx wrangler dev
```

The mukoko weather binding only works against the real account.
