// Dated datasets that have no live API. Each entry names its source, so the page can show it.
// Update these by hand when the publisher releases new figures.

// ZIMSTAT monthly consumer price index releases (PDF and .xls only, no API).
// https://zimstat.co.zw/consumer-price-index/
export const ZIMSTAT_CPI = {
  month: "November 2026",
  monthKey: 202611,
  released: "2026-11-25",
  zwg: {
    yoy: 4.3,
    mom: 0.2,
    index: 199.0,
    base: "April 2024 = 100",
    url: "https://www.zimstat.co.zw/wp-content/uploads/Macro/Prices/CPI/2026/CPI_ZWG_11_2026.pdf",
  },
  usd: {
    yoy: 3.4,
    mom: 0.3,
    index: 126.55,
    base: "June 2022 = 100",
    url: "https://www.zimstat.co.zw/wp-content/uploads/Macro/Prices/CPI/2026/CPI_USD_11_2026.pdf",
  },
};

// ZIMSTAT tourist arrivals, from Zimbabwe Tourism Authority records. Annual totals are the sum of
// the four quarters in ZIMSTAT's "Tourist Arrivals, Room and Bed Nights Occupancy Rate Indices",
// 4th Quarter 2025, Appendix 4.
// https://www.zimstat.co.zw/wp-content/uploads/production/tourism/2025/Q4/4th_Quarter_2025_Tourist_Arrival_Room_and_Bed_Occupancy_Rate_Index.pdf
export const TOURISM_ARRIVALS = [
  { year: 2023, value: 1602781 },
  { year: 2024, value: 1613901 },
  { year: 2025, value: 1776883 },
];
// The newest quarterly release, for the tile on the page.
export const TOURISM_LATEST = {
  quarter: "Q1 2026",
  quarterKey: 20261,
  yoy: 10.6,
  index: 141.4,
  base: "Q1 2023 = 100",
  roomIndexYoy: 4.7,
  lastYear: { year: 2025, arrivals: 1776883, yoy: 10.1 },
  url: "https://www.zimstat.co.zw/wp-content/uploads/production/tourism/2026/Q1/1st_Quarter_2026%20_Tourist_Arrival_Room_and%20_Bed_Occupancy_Rate_Index_DG.pdf",
};

// AidData, Global Chinese Development Finance dataset v3.0: Zimbabwe profile, 2000 to 2023.
export const CHINA_FINANCE = {
  period: "2000 to 2023",
  totalUsdBn: 5.3,
  projects: 229,
  loansUsdBn: 4.7,
  loanShare: 89,
  grantsUsdM: 560,
  lenders: [
    { name: "China Eximbank", amount: "US$3.1bn", detail: "20 loans" },
    { name: "China Development Bank", amount: "US$945m" },
    { name: "MOFCOM", amount: "US$369m", detail: "27 grants and loans" },
  ],
  largest:
    "US$1bn China Eximbank credit for the Hwange power station expansion (2015)",
  prices: "constant 2023 US$",
  source: "AidData, Global Chinese Development Finance v3.0",
  url: "https://docs.aiddata.org/ad4/pdfs/chinese-development-finance-profiles/2026/Zimbabwe_2000_2023_China_Development_Finance_Profile.pdf",
};

// Provinces. Area is computed from the geoBoundaries ADM1 outline (CC BY 4.0).
// Population: ZIMSTAT 2022 Population and Housing Census, final counts.
// Poverty: ZIMSTAT 2021 Poverty Atlas, from the 2017 PICES survey (people below the
// total consumption poverty line, and below the food poverty line).
export const PROVINCE_SOURCES = {
  population: {
    label: "ZIMSTAT, 2022 census",
    url: "https://www.zimstat.co.zw/wp-content/uploads/publications/Population/population/phc2022/2022_PHC_Report_27012023_Final.pdf",
  },
  poverty: {
    label: "ZIMSTAT 2021 Poverty Atlas, 2017 PICES survey",
    url: "https://www.zimstat.co.zw/wp-content/uploads/Macro/Poverty_Statistics/2021_Zimbabwe_Poverty_Atlas_12_2021_31012022.pdf",
  },
  area: {
    label: "geoBoundaries ADM1 outline",
    url: "https://www.geoboundaries.org",
  },
};

export const PROVINCES = {
  Bulawayo: {
    pop2012: 653337,
    pop2022: 665952,
    areaKm2: 547,
    poor: 14.9,
    extreme: 2.6,
    guide: "/destinations/bulawayo",
  },
  Harare: {
    pop2012: 2123132,
    pop2022: 2427231,
    areaKm2: 943,
    poor: 20.0,
    extreme: 10.4,
    guide: "/destinations/harare",
  },
  Manicaland: {
    pop2012: 1752698,
    pop2022: 2037703,
    areaKm2: 35952,
    poor: 64.5,
    extreme: 37.5,
    guide: "/destinations/mutare",
  },
  "Mashonaland Central": {
    pop2012: 1152520,
    pop2022: 1384891,
    areaKm2: 28288,
    poor: 57.4,
    extreme: 32.6,
    guide: "/destinations/provinces-regions",
  },
  "Mashonaland East": {
    pop2012: 1344955,
    pop2022: 1731173,
    areaKm2: 32275,
    poor: 65.5,
    extreme: 41.8,
    guide: "/destinations/provinces-regions",
  },
  "Mashonaland West": {
    pop2012: 1501656,
    pop2022: 1893584,
    areaKm2: 57871,
    poor: 62.2,
    extreme: 41.0,
    guide: "/destinations/lake-kariba",
  },
  Masvingo: {
    pop2012: 1485090,
    pop2022: 1638528,
    areaKm2: 56612,
    poor: 56.9,
    extreme: 29.7,
    guide: "/destinations/great-zimbabwe",
  },
  "Matabeleland North": {
    pop2012: 749017,
    pop2022: 827645,
    areaKm2: 75690,
    poor: 74.8,
    extreme: 51.6,
    guide: "/destinations/victoria-falls",
  },
  "Matabeleland South": {
    pop2012: 683893,
    pop2022: 760345,
    areaKm2: 54273,
    poor: 55.9,
    extreme: 28.0,
    guide: "/destinations/matobo-hills",
  },
  Midlands: {
    pop2012: 1614941,
    pop2022: 1811905,
    areaKm2: 49511,
    poor: 55.3,
    extreme: 29.6,
    guide: "/destinations/gweru",
  },
};

// Turning points drawn on the charts and listed under "How we got here". Each date names the
// source it was checked against. Keep the wording short and plain; the charts carry the numbers.
export const EVENTS = [
  {
    year: 1980,
    date: "March 1980",
    short: "Z$",
    title: "Independence and the Zimbabwe dollar",
    text: "The Rhodesian dollar's link to the South African rand ended and the currency was renamed the Zimbabwe dollar, managed against the US dollar.",
    source:
      "IMF, Currency Options for Zimbabwe (2019), exchange rate history table",
    url: "https://www.imf.org/-/media/files/countries/resrep/zwe/201905-currency-options-for-zimbabwe-presentation-feb-czi-2019-final.pdf",
  },
  {
    year: 2000,
    date: "2000",
    short: "Land",
    title: "Fast-track land reform",
    text: "The government began seizing commercial farms. Farm output and exports fell sharply in the years that followed, which shows in GDP and exports from 2000.",
    source: "Wikipedia, Land reform in Zimbabwe",
    url: "https://en.wikipedia.org/wiki/Land_reform_in_Zimbabwe",
  },
  {
    year: 2008,
    date: "November 1997 to March 2009",
    short: "Hyper",
    title: "Hyperinflation",
    text: "The Zimbabwe dollar lost value faster and faster, with repeated large devaluations, until prices were rising by the day in 2008. This is the spike at the top of the inflation chart.",
    source: "IMF, Currency Options for Zimbabwe (2019)",
    url: "https://www.imf.org/-/media/files/countries/resrep/zwe/201905-currency-options-for-zimbabwe-presentation-feb-czi-2019-final.pdf",
  },
  {
    year: 2009,
    date: "12 April 2009",
    short: "US$",
    title: "The US dollar replaces the Zimbabwe dollar",
    text: "Zimbabwe stopped using its own currency and traded in US dollars and other foreign currencies. Inflation fell to low single digits and growth returned.",
    source: "IMF, Currency Options for Zimbabwe (2019)",
    url: "https://www.imf.org/-/media/files/countries/resrep/zwe/201905-currency-options-for-zimbabwe-presentation-feb-czi-2019-final.pdf",
  },
  {
    year: 2016,
    date: "November 2016",
    short: "Bond",
    title: "Bond notes",
    text: "The US dollar-only period ended in October 2016. Bond notes and electronic balances, officially equal to US dollars, began trading below them.",
    source: "IMF, Currency Options for Zimbabwe (2019)",
    url: "https://www.imf.org/-/media/files/countries/resrep/zwe/201905-currency-options-for-zimbabwe-presentation-feb-czi-2019-final.pdf",
  },
  {
    year: 2019,
    date: "June 2019",
    short: "ZWL",
    title: "The Zimbabwe dollar returns",
    text: "Bond notes and electronic dollars became the new Zimbabwe dollar (ZWL), the only legal tender for a time. Inflation surged again from 2019.",
    source: "Bloomberg, 24 June 2019",
    url: "https://www.bloomberg.com/news/articles/2019-06-24/zimbabwe-s-dollar-returns-a-decade-after-it-became-worthless",
  },
  {
    year: 2024,
    date: "5 April 2024",
    short: "ZiG",
    title: "ZiG launched",
    text: "The Reserve Bank replaced the Zimbabwe dollar with Zimbabwe Gold (ZiG, code ZWG), backed by gold and foreign currency reserves.",
    source: "EWN (AFP), 5 April 2024",
    url: "https://ewn.co.za/2024/04/05/zimbabwe-launches-new-gold-backed-currency",
  },
];
