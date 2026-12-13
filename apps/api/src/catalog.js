// What the API holds: its sources, indicators and the upstream series that fill them.
// Licence fields are what each publisher's own terms page says; see the README for
// the pages read and the date they were checked.

export const COUNTRIES = {
  ZWE: "Zimbabwe",
  ZAF: "South Africa",
  ZMB: "Zambia",
  BWA: "Botswana",
  MOZ: "Mozambique",
};
export const NEIGHBOURS = ["ZWE", "ZAF", "ZMB", "BWA", "MOZ"];

// allow_training is only the starting value, written when a source is first added. After that the
// database holds the switch (see the README), and a deploy never changes it back.
// public: false keeps a source's rows off the public /v1 endpoints.
// Terms were read on 13 December 2026 (last_reviewed).
const REVIEWED = "2026-12-13";
export const SOURCES = [
  {
    id: "wb",
    name: "World Development Indicators",
    publisher: "World Bank",
    url: "https://data.worldbank.org",
    licence: "CC BY 4.0",
    licence_url:
      "https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets",
    attribution: "The World Bank: World Development Indicators",
    public: true,
    allow_training: true,
    training_note:
      "Open licence allows reuse with attribution. AI training isn't mentioned.",
    note: "Some series carry third-party terms; see each value's source_code on data.worldbank.org.",
  },
  {
    id: "imf",
    name: "World Economic Outlook (DataMapper)",
    publisher: "International Monetary Fund",
    url: "https://www.imf.org/external/datamapper",
    licence: "IMF copyright and usage terms",
    licence_url: "https://www.imf.org/en/About/copyright-and-terms",
    attribution: "International Monetary Fund, World Economic Outlook",
    public: true,
    allow_training: false,
    training_note:
      "The IMF's terms don't permit training large language models without its explicit permission (copyright@imf.org).",
    note: "Years from the current year on are IMF forecasts (forecast = true).",
  },
  {
    id: "zimstat",
    name: "Zimbabwe National Statistics Agency releases",
    publisher: "ZIMSTAT",
    url: "https://www.zimstat.co.zw",
    licence: "Not stated by the publisher",
    licence_url: null,
    attribution: "ZIMSTAT",
    public: true,
    allow_training: false,
    training_note:
      "No licence published. Off for training until Nyuchi has asked ZIMSTAT for permission.",
    note: "Entered by hand from ZIMSTAT's PDF and Excel releases; each value links to its release.",
  },
  {
    id: "rbz",
    name: "Daily interbank exchange rates",
    publisher: "Reserve Bank of Zimbabwe",
    url: "https://www.rbz.co.zw/index.php/research/markets/exchange-rates",
    licence: "Not stated by the publisher",
    licence_url: null,
    attribution: "Reserve Bank of Zimbabwe",
    public: true,
    allow_training: false,
    training_note:
      "No licence published. Off for training until Nyuchi has asked the Reserve Bank for permission.",
    note: "The official ZiG (ZWG) interbank rate, read from the Reserve Bank's daily rates file, back to the ZiG's launch in April 2024.",
  },
  {
    id: "er-api",
    name: "ExchangeRate-API open access",
    publisher: "ExchangeRate-API",
    url: "https://www.exchangerate-api.com/docs/free",
    licence: "Open access, end use only",
    licence_url: "https://www.exchangerate-api.com/terms",
    attribution:
      "Rates By Exchange Rate API (https://www.exchangerate-api.com)",
    public: false,
    allow_training: false,
    training_note:
      "Terms limit use to the subscriber's own end purposes and bar re-serving the rates.",
    note: "Kept on the private side only. Snapshotted once a day from 13 December 2026.",
  },
  {
    id: "imf-imts",
    name: "International Trade in Goods (by partner country)",
    publisher: "International Monetary Fund",
    url: "https://data.imf.org/en/datasets/IMF.STA:IMTS",
    licence: "IMF copyright and usage terms",
    licence_url: "https://www.imf.org/en/About/copyright-and-terms",
    attribution:
      "International Monetary Fund, International Trade in Goods (by partner country)",
    public: true,
    allow_training: false,
    training_note:
      "The IMF's terms don't permit training large language models without its explicit permission (copyright@imf.org).",
    note: "Exports free on board and imports including freight and insurance, in US dollars. Many of Zimbabwe's figures are mirror data, worked out from what the partner country reported (derivation M).",
  },
  {
    id: "usgs",
    name: "Minerals Yearbook, volume III: Zimbabwe",
    publisher: "U.S. Geological Survey",
    url: "https://www.usgs.gov/centers/national-minerals-information-center/africa-and-middle-east",
    licence: "Public domain (U.S. government work)",
    licence_url:
      "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits",
    attribution: "U.S. Geological Survey, Minerals Yearbook",
    public: true,
    allow_training: true,
    training_note:
      "U.S. government works are in the public domain; USGS asks for credit.",
    note: "Mine and smelter production by mineral, entered by hand from the yearbook's tables. The yearbook runs two to three years behind.",
  },
  {
    id: "zera",
    name: "Current fuel prices",
    publisher: "Zimbabwe Energy Regulatory Authority",
    url: "https://www.zera.co.zw/",
    licence:
      "All rights reserved by the publisher; figures shown as cited facts",
    licence_url: "https://www.zera.co.zw/",
    attribution: "Zimbabwe Energy Regulatory Authority (ZERA)",
    public: true,
    allow_training: false,
    training_note:
      "No licence published. Off for training until Nyuchi has asked ZERA.",
    note: "Read from ZERA's home page several times a day; each price is kept from the date ZERA set it.",
  },
  {
    id: "zra",
    name: "Lake Kariba levels",
    publisher: "Zambezi River Authority",
    url: "https://www.zambezira.org/hydrology/lake-levels",
    licence:
      "All rights reserved by the publisher; figures shown as cited facts",
    licence_url: "https://www.zambezira.org/",
    attribution: "Zambezi River Authority",
    public: true,
    allow_training: false,
    training_note:
      "No licence published. Off for training until Nyuchi has asked the Authority.",
    note: "The page shows the last two weeks; the history here is built up from each reading. Kariba's level drives how much power its hydro station can make.",
  },
  {
    id: "timb",
    name: "Tobacco sales",
    publisher: "Tobacco Industry and Marketing Board",
    url: "https://www.timb.co.zw/",
    licence:
      "All rights reserved by the publisher; figures shown as cited facts",
    licence_url: "https://www.timb.co.zw/",
    attribution: "Tobacco Industry and Marketing Board (TIMB)",
    public: true,
    allow_training: false,
    training_note:
      "No licence published. Off for training until Nyuchi has asked TIMB.",
    note: "TIMB's daily sales ticker during the selling season (about March to September): mass sold so far and the average price.",
  },
  {
    id: "aiddata",
    name: "Global Chinese Development Finance Dataset v3.0",
    publisher: "AidData, William & Mary",
    url: "https://www.aiddata.org/data/aiddatas-global-chinese-development-finance-dataset-version-3-0",
    licence: "Reuse allowed, including commercial, with attribution",
    licence_url:
      "https://www.aiddata.org/data/aiddatas-global-chinese-development-finance-dataset-version-3-0",
    attribution:
      "AidData, Global Chinese Development Finance Dataset, Version 3.0",
    public: true,
    allow_training: true,
    training_note:
      "Reuse allowed with attribution. AI training isn't mentioned.",
    note: null,
  },
  {
    id: "mukoko-weather",
    name: "mukoko weather",
    publisher: "Nyuchi Africa",
    url: "https://weather.mukoko.com",
    licence: "Nyuchi's own service; forecasts via Open-Meteo, CC BY 4.0",
    licence_url: "https://open-meteo.com/en/licence",
    attribution: "mukoko weather; weather data by Open-Meteo.com",
    public: true,
    allow_training: true,
    training_note:
      "Underlying model data is CC BY 4.0 (one Met Office feed is CC BY-SA). Open-Meteo's free API is for non-commercial use.",
    note: "The day's forecast for each provincial capital, kept once a day.",
  },
].map((s) => ({ ...s, last_reviewed: REVIEWED }));

// fmt hints how the dashboard formats a value; scale converts the upstream unit.
export const INDICATORS = [
  {
    id: "inflation",
    title: "Inflation",
    unit: "consumer prices, annual %",
    fmt: "pct",
    series: [
      { source: "wb", code: "FP.CPI.TOTL.ZG", countries: NEIGHBOURS },
      { source: "imf", code: "PCPIPCH", countries: ["ZWE"] },
    ],
  },
  {
    id: "gdp_growth",
    title: "GDP growth",
    unit: "real, annual %",
    fmt: "pct",
    series: [
      { source: "wb", code: "NY.GDP.MKTP.KD.ZG", countries: NEIGHBOURS },
      { source: "imf", code: "NGDP_RPCH", countries: ["ZWE"] },
    ],
  },
  {
    id: "gdp_usd",
    title: "GDP",
    unit: "current US$ billions",
    fmt: "usd_bn",
    series: [
      { source: "wb", code: "NY.GDP.MKTP.CD", countries: ["ZWE"], scale: 1e-9 },
      { source: "imf", code: "NGDPD", countries: ["ZWE"] },
    ],
  },
  {
    id: "gdp_per_person",
    title: "GDP per person",
    unit: "current US$",
    fmt: "usd",
    series: [{ source: "wb", code: "NY.GDP.PCAP.CD", countries: NEIGHBOURS }],
  },
  {
    id: "current_account",
    title: "Current account balance",
    unit: "% of GDP",
    fmt: "pct",
    series: [
      { source: "wb", code: "BN.CAB.XOKA.GD.ZS", countries: ["ZWE"] },
      { source: "imf", code: "BCA_NGDPD", countries: ["ZWE"] },
    ],
  },
  {
    id: "government_debt",
    title: "Government debt",
    unit: "gross, % of GDP",
    fmt: "pct",
    group: "government",
    series: [
      { source: "imf", code: "GGXWDG_NGDP", countries: ["ZWE"] },
      { source: "wb", code: "GC.DOD.TOTL.GD.ZS", countries: ["ZWE"] },
    ],
  },
  {
    id: "exports",
    title: "Exports",
    unit: "goods and services, % of GDP",
    fmt: "pct",
    series: [{ source: "wb", code: "NE.EXP.GNFS.ZS", countries: ["ZWE"] }],
  },
  {
    id: "tourist_arrivals",
    title: "Tourist arrivals",
    unit: "international visitors a year, millions",
    fmt: "count_m",
    series: [
      { source: "wb", code: "ST.INT.ARVL", countries: ["ZWE"], scale: 1e-6 },
      {
        source: "zimstat",
        dataset: "TOURISM_ARRIVALS",
        countries: ["ZWE"],
        scale: 1e-6,
      },
    ],
  },
  {
    id: "remittances",
    title: "Money sent home",
    unit: "personal remittances received, current US$ billions",
    fmt: "usd_bn",
    series: [
      {
        source: "wb",
        code: "BX.TRF.PWKR.CD.DT",
        countries: ["ZWE"],
        scale: 1e-9,
      },
    ],
  },
  {
    id: "remittances_gdp",
    title: "Money sent home",
    unit: "personal remittances received, % of GDP",
    fmt: "pct",
    series: [
      { source: "wb", code: "BX.TRF.PWKR.DT.GD.ZS", countries: NEIGHBOURS },
    ],
  },
  {
    id: "fdi",
    title: "Foreign direct investment",
    unit: "net inflows, current US$ millions",
    fmt: "usd_m",
    series: [
      {
        source: "wb",
        code: "BX.KLT.DINV.CD.WD",
        countries: ["ZWE"],
        scale: 1e-6,
      },
    ],
  },
  {
    id: "fdi_gdp",
    title: "Foreign direct investment",
    unit: "net inflows, % of GDP",
    fmt: "pct",
    series: [
      { source: "wb", code: "BX.KLT.DINV.WD.GD.ZS", countries: NEIGHBOURS },
    ],
  },
  {
    id: "fx_official",
    title: "Official exchange rate",
    unit: "local currency per US$, yearly average",
    fmt: "rate",
    series: [{ source: "wb", code: "PA.NUS.FCRF", countries: ["ZWE"] }],
  },
  {
    id: "cpi_zwg_yoy",
    title: "Inflation, prices in ZiG",
    unit: "year-on-year %, monthly",
    fmt: "pct",
    frequency: "monthly",
    series: [{ source: "zimstat", dataset: "CPI_ZWG", countries: ["ZWE"] }],
  },
  {
    id: "cpi_usd_yoy",
    title: "Inflation, prices in US dollars",
    unit: "year-on-year %, monthly",
    fmt: "pct",
    frequency: "monthly",
    series: [{ source: "zimstat", dataset: "CPI_USD", countries: ["ZWE"] }],
  },
  {
    id: "mining_gold",
    title: "Gold",
    unit: "mine production, kilograms of gold",
    fmt: "kg",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_GOLD", countries: ["ZWE"] }],
  },
  {
    id: "mining_pgm",
    title: "Platinum-group metals",
    unit: "mine production, kilograms of metal (platinum, palladium, rhodium, iridium, ruthenium)",
    fmt: "kg",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_PGM", countries: ["ZWE"] }],
  },
  {
    id: "mining_platinum",
    title: "Platinum",
    unit: "mine production, kilograms of platinum",
    fmt: "kg",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_PLATINUM", countries: ["ZWE"] }],
  },
  {
    id: "mining_palladium",
    title: "Palladium",
    unit: "mine production, kilograms of palladium",
    fmt: "kg",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_PALLADIUM", countries: ["ZWE"] }],
  },
  {
    id: "mining_chromite",
    title: "Chrome ore",
    unit: "mine production of chromite, tonnes",
    fmt: "t",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_CHROMITE", countries: ["ZWE"] }],
  },
  {
    id: "mining_ferrochrome",
    title: "Ferrochrome",
    unit: "smelter production, tonnes",
    fmt: "t",
    group: "mining",
    series: [
      { source: "usgs", dataset: "USGS_FERROCHROME", countries: ["ZWE"] },
    ],
  },
  {
    id: "mining_nickel",
    title: "Nickel",
    unit: "mine production, tonnes of nickel contained",
    fmt: "t",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_NICKEL", countries: ["ZWE"] }],
  },
  {
    id: "mining_diamonds",
    title: "Diamonds",
    unit: "production, carats (about 10% gem quality)",
    fmt: "carats",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_DIAMONDS", countries: ["ZWE"] }],
  },
  {
    id: "mining_lithium",
    title: "Lithium ore",
    unit: "petalite and lepidolite production, tonnes",
    fmt: "t",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_LITHIUM", countries: ["ZWE"] }],
  },
  {
    id: "mining_coal",
    title: "Coal",
    unit: "production, thousand tonnes",
    fmt: "kt",
    group: "mining",
    series: [{ source: "usgs", dataset: "USGS_COAL", countries: ["ZWE"] }],
  },
  {
    id: "mining_export_share",
    title: "Ores and metals exports",
    unit: "% of merchandise exports (excludes gold and diamonds)",
    fmt: "pct",
    group: "mining",
    series: [
      { source: "wb", code: "TX.VAL.MMTL.ZS.UN", countries: NEIGHBOURS },
    ],
  },
  {
    id: "cereal_production",
    title: "Cereal harvest",
    unit: "tonnes a year (maize, wheat, sorghum and other cereals)",
    fmt: "t",
    group: "farming",
    series: [{ source: "wb", code: "AG.PRD.CREL.MT", countries: ["ZWE"] }],
  },
  {
    id: "agriculture_share",
    title: "Farming's share of the economy",
    unit: "agriculture, forestry and fishing, % of GDP",
    fmt: "pct",
    group: "farming",
    series: [{ source: "wb", code: "NV.AGR.TOTL.ZS", countries: NEIGHBOURS }],
  },
  {
    id: "electricity_access",
    title: "Homes with electricity",
    unit: "% of people with access to electricity",
    fmt: "pct",
    group: "energy",
    series: [{ source: "wb", code: "EG.ELC.ACCS.ZS", countries: NEIGHBOURS }],
  },
  {
    id: "lending_rate",
    title: "Bank lending rate",
    unit: "average rate banks charge, %",
    fmt: "pct",
    group: "money",
    series: [{ source: "wb", code: "FR.INR.LEND", countries: ["ZWE"] }],
  },
  {
    id: "deposit_rate",
    title: "Bank deposit rate",
    unit: "average rate banks pay on deposits, %",
    fmt: "pct",
    group: "money",
    series: [{ source: "wb", code: "FR.INR.DPST", countries: ["ZWE"] }],
  },
  {
    id: "broad_money",
    title: "Money in the economy",
    unit: "broad money, % of GDP",
    fmt: "pct",
    group: "money",
    series: [{ source: "wb", code: "FM.LBL.BMNY.GD.ZS", countries: ["ZWE"] }],
  },
  {
    id: "gov_revenue",
    title: "Government revenue",
    unit: "general government revenue, % of GDP",
    fmt: "pct",
    group: "government",
    series: [{ source: "imf", code: "GGR_NGDP", countries: ["ZWE"] }],
  },
  {
    id: "gov_spending",
    title: "Government spending",
    unit: "general government total expenditure, % of GDP",
    fmt: "pct",
    group: "government",
    series: [{ source: "imf", code: "GGX_NGDP", countries: ["ZWE"] }],
  },
  {
    id: "gov_balance",
    title: "Budget balance",
    unit: "general government net lending (+) or borrowing (-), % of GDP",
    fmt: "pct",
    group: "government",
    series: [{ source: "imf", code: "GGXCNL_NGDP", countries: ["ZWE"] }],
  },
  {
    id: "interest_payments",
    title: "Interest on government debt",
    unit: "interest payments, % of revenue",
    fmt: "pct",
    group: "government",
    series: [{ source: "wb", code: "GC.XPN.INTP.RV.ZS", countries: ["ZWE"] }],
  },
  {
    id: "fuel_petrol_usd",
    title: "Petrol price",
    unit: "US$ a litre, petrol blend, set by ZERA",
    fmt: "usd",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zera", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "fuel_diesel_usd",
    title: "Diesel price",
    unit: "US$ a litre, set by ZERA",
    fmt: "usd",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zera", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "fuel_lpg_usd",
    title: "Cooking gas (LPG) price",
    unit: "US$ a kilogram, set by ZERA",
    fmt: "usd",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zera", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "fuel_petrol_zwg",
    title: "Petrol price in ZiG",
    unit: "ZiG a litre, petrol blend, set by ZERA",
    fmt: "zwg",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zera", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "fuel_diesel_zwg",
    title: "Diesel price in ZiG",
    unit: "ZiG a litre, set by ZERA",
    fmt: "zwg",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zera", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "kariba_level",
    title: "Lake Kariba level",
    unit: "metres above sea level (operating range 475.5 to 488.5)",
    fmt: "m",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zra", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "kariba_storage",
    title: "Lake Kariba usable water",
    unit: "% of usable storage",
    fmt: "pct",
    frequency: "daily",
    group: "energy",
    series: [{ source: "zra", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "tobacco_sold",
    title: "Tobacco sold this season",
    unit: "kilograms sold at auction and contract floors, season to date",
    fmt: "kg",
    frequency: "daily",
    group: "farming",
    series: [{ source: "timb", feed: true, countries: ["ZWE"] }],
  },
  {
    id: "tobacco_price",
    title: "Tobacco average price",
    unit: "US$ a kilogram, season average to date",
    fmt: "usd",
    frequency: "daily",
    group: "farming",
    series: [{ source: "timb", feed: true, countries: ["ZWE"] }],
  },
];

// Bump when INDICATORS changes, so the first request after a deploy loads the new series
// instead of waiting for the night.
export const CATALOG_VERSION = "2026-12-14b";

// Topics the dashboard has a page for; each indicator with a group belongs to one.
export const TOPICS = [
  "mining",
  "farming",
  "energy",
  "cost_of_living",
  "money",
  "government",
];

export const CURRENCIES = [
  "ZWG",
  "ZAR",
  "CNY",
  "BWP",
  "ZMW",
  "MZN",
  "EUR",
  "GBP",
];

// Rate sources served on the public side. ExchangeRate-API's terms keep it private.
export const PUBLIC_RATE_SOURCES = ["rbz"];

// Where the training flag applies: indicator ids, plus these two non-indicator series.
export const SERIES_IDS = [
  ...INDICATORS.map((i) => i.id),
  "fx_rates",
  "weather_daily",
];

// The provincial capitals, for the daily weather record.
export const CAPITALS = [
  { province: "Harare", city: "Harare", lat: -17.829, lon: 31.054 },
  { province: "Bulawayo", city: "Bulawayo", lat: -20.15, lon: 28.583 },
  { province: "Manicaland", city: "Mutare", lat: -18.971, lon: 32.671 },
  {
    province: "Mashonaland Central",
    city: "Bindura",
    lat: -17.302,
    lon: 31.331,
  },
  {
    province: "Mashonaland East",
    city: "Marondera",
    lat: -18.185,
    lon: 31.552,
  },
  { province: "Mashonaland West", city: "Chinhoyi", lat: -17.362, lon: 30.2 },
  { province: "Masvingo", city: "Masvingo", lat: -20.073, lon: 30.833 },
  { province: "Matabeleland North", city: "Lupane", lat: -18.931, lon: 27.807 },
  { province: "Matabeleland South", city: "Gwanda", lat: -20.939, lon: 29.012 },
  { province: "Midlands", city: "Gweru", lat: -19.45, lon: 29.817 },
];
