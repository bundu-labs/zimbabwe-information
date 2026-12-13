// Figures with no live API, entered by hand from the publisher's own release, and the turning
// points listed at /v1/events. Each value links to the release it came from.

const TOURISM_Q4_2025 =
  "https://www.zimstat.co.zw/wp-content/uploads/production/tourism/2025/Q4/4th_Quarter_2025_Tourist_Arrival_Room_and_Bed_Occupancy_Rate_Index.pdf";

// The USGS table's page, for every value entered from it.
const USGS_2022 =
  "https://www.usgs.gov/media/files/mineral-industry-zimbabwe-2022-tables-only-release-xlsx";
const usgs = (values) =>
  values.map((value, i) => ({
    period: String(2018 + i),
    year: 2018 + i,
    value,
    url: USGS_2022,
  }));

export const DATASETS = {
  // USGS Minerals Yearbook 2022, Zimbabwe, Table 1: production of mineral commodities, 2018 to
  // 2022 (advance release posted 3 February 2025). US government work, public domain. Add the next
  // edition's figures here when USGS posts it.
  USGS_GOLD: usgs([35054, 29386, 20873, 31477, 37355]),
  USGS_PLATINUM: usgs([14703, 13857, 15005, 14732, 17104]),
  USGS_PALLADIUM: usgs([12094, 11640, 12890, 12619, 14337]),
  USGS_PGM: usgs([29900, 28400, 31100, 30600, 34800]),
  USGS_CHROMITE: usgs([1756126, 1550064, 1196837, 1325126, 1623159]),
  USGS_FERROCHROME: usgs([365000, 311500, 134000, 306847, 395097]),
  USGS_NICKEL: usgs([17850, 16593, 16480, 15760, 14260]),
  USGS_DIAMONDS: usgs([3255079, 2108261, 2670458, 4225181, 4461450]),
  USGS_LITHIUM: usgs([80000, 62623, 20859, 40726, 105495]),
  USGS_COAL: usgs([3348, 2078, 2751, 3246, 4043]),
  // ZIMSTAT tourist arrivals from Zimbabwe Tourism Authority records: the sum of the four quarters
  // in Appendix 4 of the 4th Quarter 2025 release.
  TOURISM_ARRIVALS: [
    { period: "2023", year: 2023, value: 1602781, url: TOURISM_Q4_2025 },
    { period: "2024", year: 2024, value: 1613901, url: TOURISM_Q4_2025 },
    { period: "2025", year: 2025, value: 1776883, url: TOURISM_Q4_2025 },
  ],
  // ZIMSTAT monthly CPI, year-on-year change. Add each month's release here.
  CPI_ZWG: [
    {
      period: "2026-11",
      year: 2026,
      value: 4.3,
      url: "https://www.zimstat.co.zw/wp-content/uploads/Macro/Prices/CPI/2026/CPI_ZWG_11_2026.pdf",
    },
  ],
  CPI_USD: [
    {
      period: "2026-11",
      year: 2026,
      value: 3.4,
      url: "https://www.zimstat.co.zw/wp-content/uploads/Macro/Prices/CPI/2026/CPI_USD_11_2026.pdf",
    },
  ],
};

// The newest ZIMSTAT releases held here; /v1/releases says when ZIMSTAT has published newer ones.
export const RELEASES_SHOWN = {
  cpi: { label: "November 2026", key: 202611 },
  tourism: { label: "Q1 2026", key: 20261 },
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
