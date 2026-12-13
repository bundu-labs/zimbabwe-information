# Zimbabwe economy dashboard

Zimbabwe's economy from several open sources side by side, served from one Cloudflare Worker at
**[economy.travel-info.co.zw](https://economy.travel-info.co.zw)**. Part of the Zimbabwe Travel Information guide
([www.travel-info.co.zw](https://www.travel-info.co.zw)), which the sidebar and footer link to.

## What it shows

- **Compare sources:** each chart plots one measure from every open source that publishes it
  (World Bank and IMF today) on a single axis. Years where the sources moved in opposite directions
  are shaded, and each chart says how many years they agreed and where the widest gap is.
  IMF years from the current year on are forecasts and are drawn dashed. Every chart has a table view,
  a CSV download of its full history and an embed code.
- **Full history:** series go back as far as each source does (World Bank to 1960, IMF to 1980). The
  "Years" control in the top bar picks 1960, 1980 (default), 2000 or 2010 for every chart.
- **Turning points:** dotted lines on every chart for dates that explain the big moves (1980, 2000,
  hyperinflation, the 2009 move to the US dollar, bond notes, the 2019 Zimbabwe dollar, ZiG in 2024),
  listed with a source each under "How we got here". Edit them in `EVENTS` in `src/datasets.js`.
- **Tourism and money flows:** tourist arrivals (World Bank to 2020, ZIMSTAT from 2023), remittances and
  foreign direct investment.
- **Neighbours:** Zimbabwe beside South Africa, Zambia, Botswana and Mozambique on five World Bank measures.
- **Provinces:** a choropleth of the ten provinces (population, density, growth, poverty, extreme
  poverty) on the Nyuchi Maps basemap, with live weather pins and links to each province's guide page.
  Browsers without WebGL get the province table instead.
- **Weather now:** current conditions in each provincial capital from mukoko weather.
- **Exchange rates:** official USD to ZWG, ZAR and CNY, and the World Bank's yearly official rate back to 1960.
- **Other perspectives:** ZIMSTAT's monthly CPI and AidData's figures on Chinese development finance.
- **Sources and methods:** what is live, what is dated, and what was checked but isn't shown yet.

## Sources

| Source                                                          | How                                                                                                              | Freshness          |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------ |
| World Bank Open Data API                                        | live, keyless                                                                                                    | cached 6 h         |
| IMF DataMapper (WEO)                                            | live, keyless                                                                                                    | cached 6 h         |
| ExchangeRate-API open endpoint                                  | live, keyless; keep the footer attribution                                                                       | cached 6 h         |
| mukoko weather (`mukoko-weather-api`)                           | **service binding** `WEATHER`, public `/v1/weather` route                                                        | cached 15 min      |
| Nyuchi Maps (`nyuchi-maps`)                                     | **service binding** `MAPS`, proxied at `/maps/v1/*`                                                              | cached 1 to 7 days |
| geoBoundaries ZWE ADM1                                          | fetched and simplified in the Worker                                                                             | cached 7 days      |
| ZIMSTAT CPI, tourist arrivals, 2022 census, 2017 poverty survey | entered by hand in `src/datasets.js`; the Worker reads ZIMSTAT's CPI and tourism pages and flags a newer release | checked every 6 h  |
| AidData GCDF v3.0                                               | entered by hand in `src/datasets.js`                                                                             | 2000 to 2023       |

Checked but not shown: FAOSTAT (service down when built), UN Comtrade (needs an API key),
Reserve Bank of Zimbabwe (no machine-readable rate), AfDB / SADC / UNECA (no confirmed open endpoint).

## Routes

| Path             | Returns                                                                |
| ---------------- | ---------------------------------------------------------------------- |
| `/`              | The dashboard page                                                     |
| `/api/data`      | Comparison series, exchange rates and dated datasets (JSON, CORS open) |
| `/api/weather`   | Weather in the ten provincial capitals (JSON)                          |
| `/api/provinces` | Province outlines with population and poverty figures (GeoJSON)        |
| `/maps/v1/...`   | Nyuchi Maps styles, TileJSON, tiles, fonts and sprites                 |

Embed one chart with `/?embed=<chart id>&from=<year>` (the Embed button writes the iframe code).

API responses are cached at the edge only when every part succeeded, and kept for a week: after their
fresh time (6 h for data, 15 min for weather) the old copy is served at once while a new one is built
in the background, so a slow source never holds up a page load. The cache key carries
`CACHE_VERSION` in `src/index.js`; bump it (and the `?v=` in `src/page.html`) when a response shape changes.

## Design

**Mzizi** design system (doctrine v4.1.0), **nyuchi** brand with gold as the brand mineral: app shell with a
fixed sidebar (a popover drawer below 64rem), sticky top bar and footer, the seven-mineral strip fixed to the
left edge, Noto Serif headings, Noto Sans body, pill controls, rings instead of shadows, light and dark themes.
Token values are inlined in `src/page.html` from `mzizi-registry` `styles/globals.css`.

## Develop and deploy

```bash
npm install
npm run dev      # local preview with wrangler
npm run deploy   # deploys to the Nyuchi Web Services account; wrangler.toml attaches economy.travel-info.co.zw
```

Both service bindings need `nyuchi-maps` and `mukoko-weather-api` deployed in the same Cloudflare account.
