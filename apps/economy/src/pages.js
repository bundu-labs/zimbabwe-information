// The site's pages, grouped as the sidebar shows them. Each page lists the sections of page.html it
// keeps, and guide lists its related pages in the travel guide. Icons are Lucide glyphs, the set Mzizi's icon registry maps its semantic names to.
// Generated from lucide-static; to add a page, copy an entry and paste the icon's inner SVG.
export const GROUPS = [
  {
    name: "Overview",
    icon: null,
    pages: [
      {
        slug: "",
        nav: "Overview",
        icon: '<rect width="7" height="9" x="3" y="3" rx="1" /> <rect width="7" height="5" x="14" y="3" rx="1" /> <rect width="7" height="9" x="14" y="12" rx="1" /> <rect width="7" height="5" x="3" y="16" rx="1" />',
        sections: ["overview"],
        title: "Zim Economy: Zimbabwe's economy in open data",
        h1: "Zim Economy",
        description:
          "Zimbabwe's economy in open data: growth, inflation, the ZiG exchange rate, trade partners and mining, with the source and date of every figure.",
        guide: [
          ["Zimbabwe Travel Guide", "/introduction"],
          ["About Zimbabwe", "/about-zimbabwe"],
        ],
      },
    ],
  },
  {
    name: "Growth and prices",
    icon: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /> <polyline points="16 7 22 7 22 13" />',
    pages: [
      {
        slug: "growth",
        nav: "Growth and inflation",
        icon: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17" /> <polyline points="16 7 22 7 22 13" />',
        sections: ["compare"],
        title:
          "Zimbabwe GDP growth, inflation and debt, compared across sources",
        h1: "Growth and inflation",
        description:
          "Zimbabwe's GDP growth, inflation, debt and other headline measures from the World Bank, the IMF and ZIMSTAT, side by side, since 1960.",
        guide: [
          ["About Zimbabwe", "/about-zimbabwe"],
          [
            "Colonial era and independence",
            "/history/colonial-era-and-independence",
          ],
        ],
      },
      {
        slug: "neighbours",
        nav: "Zimbabwe and its neighbours",
        icon: '<circle cx="12" cy="12" r="10" /> <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" /> <path d="M2 12h20" />',
        sections: ["region"],
        title:
          "Zimbabwe compared with South Africa, Zambia, Botswana and Mozambique",
        h1: "Zimbabwe and its neighbours",
        description:
          "How Zimbabwe's growth, inflation, trade and investment compare with South Africa, Zambia, Botswana and Mozambique, from World Bank figures.",
        guide: [
          [
            "Zimbabwe vs Zambia vs Botswana",
            "/planning/zimbabwe-vs-zambia-vs-botswana",
          ],
        ],
      },
      {
        slug: "cost-of-living",
        nav: "Cost of living",
        icon: '<path d="m15 11-1 9" /> <path d="m19 11-4-7" /> <path d="M2 11h20" /> <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4" /> <path d="M4.5 15.5h15" /> <path d="m5 11 4-7" /> <path d="m9 11 1 9" />',
        sections: ["cost_of_living"],
        title:
          "Zimbabwe's poverty datum line: what a person needs a month, in ZiG",
        h1: "Cost of living",
        description:
          "ZIMSTAT's monthly poverty datum lines: what one person in Zimbabwe needs a month for food, and for food and other basics, in ZiG, since 2024.",
        guide: [
          ["Budget Travel", "/planning/budget-travel"],
          ["Shopping Guide", "/culture/shopping-guide"],
          ["Tipping Guide", "/essentials/tipping-guide"],
        ],
      },
    ],
  },
  {
    name: "Travel and tourism",
    icon: '<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2" /> <path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14" /> <path d="M10 20h4" /> <circle cx="16" cy="20" r="2" /> <circle cx="8" cy="20" r="2" />',
    pages: [
      {
        slug: "tourism",
        nav: "Travel and tourism",
        icon: '<path d="M6 20a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2" /> <path d="M8 18V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14" /> <path d="M10 20h4" /> <circle cx="16" cy="20" r="2" /> <circle cx="8" cy="20" r="2" />',
        sections: ["tourism"],
        title:
          "Zimbabwe tourism figures: visitor arrivals, spending and share of exports",
        h1: "Travel and tourism",
        description:
          "How many international visitors come to Zimbabwe each year, what they spend, how much of the country's export earnings tourism brings in, and what Zimbabweans spend travelling abroad.",
        guide: [
          ["First-Time Visitors", "/planning/first-time-visitors"],
          ["National Park Fees 2026", "/essentials/park-fees"],
          ["Victoria Falls", "/destinations/victoria-falls"],
          ["When to Visit Zimbabwe", "/when-to-visit"],
          ["Responsible Tourism", "/essentials/responsible-tourism"],
        ],
      },
    ],
  },
  {
    name: "Money and markets",
    icon: '<rect width="20" height="12" x="2" y="6" rx="2" /> <circle cx="12" cy="12" r="2" /> <path d="M6 12h.01M18 12h.01" />',
    pages: [
      {
        slug: "exchange-rates",
        nav: "Exchange rates",
        icon: '<rect width="20" height="12" x="2" y="6" rx="2" /> <circle cx="12" cy="12" r="2" /> <path d="M6 12h.01M18 12h.01" />',
        sections: ["fx"],
        title: "ZiG exchange rate today and since 2024, from the Reserve Bank",
        h1: "Exchange rates",
        description:
          "The official ZiG (ZWG) rate per US dollar from the Reserve Bank of Zimbabwe's daily rates, plus the rand, pula, kwacha, metical, yuan, euro and pound.",
        guide: [
          ["Currency and Money", "/essentials/currency-and-money"],
          ["First-Time Visitors", "/planning/first-time-visitors"],
        ],
      },
      {
        slug: "interest-rates",
        nav: "Interest rates and money",
        icon: '<line x1="19" x2="5" y1="5" y2="19" /> <circle cx="6.5" cy="6.5" r="2.5" /> <circle cx="17.5" cy="17.5" r="2.5" />',
        sections: ["money"],
        title:
          "Zimbabwe interest rates and money supply: lending and deposit rates",
        h1: "Interest rates and money",
        description:
          "What Zimbabwe's banks charge to lend and pay on deposits, and how much money circulates compared with the size of the economy.",
        guide: [
          ["Currency and Money", "/essentials/currency-and-money"],
          ["Business Travel Guide", "/planning/business-travel"],
        ],
      },
    ],
  },
  {
    name: "Trade and mining",
    icon: '<path d="M8 3 4 7l4 4" /> <path d="M4 7h16" /> <path d="m16 21 4-4-4-4" /> <path d="M20 17H4" />',
    pages: [
      {
        slug: "trade",
        nav: "Trade partners",
        icon: '<path d="M8 3 4 7l4 4" /> <path d="M4 7h16" /> <path d="m16 21 4-4-4-4" /> <path d="M20 17H4" />',
        sections: ["trade"],
        title:
          "Zimbabwe's top 10 trading partners: exports, imports and balance",
        h1: "Trade partners",
        description:
          "Who Zimbabwe trades with: exports, imports and the trade balance with South Africa, the UAE, China and its other top ten partners since 2010, from the IMF.",
        guide: [
          ["Business Travel Guide", "/planning/business-travel"],
          ["Beitbridge Border Crossing", "/essentials/beitbridge-border"],
        ],
      },
      {
        slug: "mining",
        nav: "Mining",
        icon: '<path d="M14.531 12.469 6.619 20.38a1 1 0 1 1-3-3l7.912-7.912" /> <path d="M15.686 4.314A12.5 12.5 0 0 0 5.461 2.958 1 1 0 0 0 5.58 4.71a22 22 0 0 1 6.318 3.393" /> <path d="M17.7 3.7a1 1 0 0 0-1.4 0l-4.6 4.6a1 1 0 0 0 0 1.4l2.6 2.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4z" /> <path d="M19.686 8.314a12.501 12.501 0 0 1 1.356 10.225 1 1 0 0 1-1.751-.119 22 22 0 0 0-3.393-6.319" />',
        sections: ["mining"],
        title:
          "Zimbabwe mining: gold, platinum, lithium, chrome, diamonds and coal output",
        h1: "Mining",
        description:
          "How much gold, platinum-group metals, chrome, nickel, diamonds, lithium and coal Zimbabwe produces each year, and how much of its exports come from minerals.",
        guide: [["Geological Wonders", "/geological"]],
      },
      {
        slug: "money-flows",
        nav: "Tourism and money flows",
        icon: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />',
        sections: ["flows"],
        title: "Zimbabwe tourist arrivals, remittances and foreign investment",
        h1: "Tourism and money flows",
        description:
          "The money that comes into Zimbabwe from abroad: tourist arrivals, remittances from family abroad and foreign direct investment, year by year.",
        guide: [["Travel Trade", "/resources/travel-trade"]],
      },
    ],
  },
  {
    name: "Farming",
    icon: '<path d="M2 22 16 8" /> <path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z" /> <path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" /> <path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" /> <path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" />',
    pages: [
      {
        slug: "farming",
        nav: "Harvests and farming",
        icon: '<path d="M2 22 16 8" /> <path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" /> <path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z" /> <path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" /> <path d="M15.47 13.47 17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" /> <path d="M19.47 9.47 21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z" />',
        sections: ["farming"],
        title: "Zimbabwe's cereal harvest and farming's share of the economy",
        h1: "Harvests and farming",
        description:
          "How much maize, wheat and other grain Zimbabwe harvests each year, and how much of the economy comes from farming.",
        guide: [["Cuisine", "/culture/cuisine"]],
      },
    ],
  },
  {
    name: "Government",
    icon: '<line x1="3" x2="21" y1="22" y2="22" /> <line x1="6" x2="6" y1="18" y2="11" /> <line x1="10" x2="10" y1="18" y2="11" /> <line x1="14" x2="14" y1="18" y2="11" /> <line x1="18" x2="18" y1="18" y2="11" /> <polygon points="12 2 20 7 4 7" />',
    pages: [
      {
        slug: "budget",
        nav: "Government budget",
        icon: '<line x1="3" x2="21" y1="22" y2="22" /> <line x1="6" x2="6" y1="18" y2="11" /> <line x1="10" x2="10" y1="18" y2="11" /> <line x1="14" x2="14" y1="18" y2="11" /> <line x1="18" x2="18" y1="18" y2="11" /> <polygon points="12 2 20 7 4 7" />',
        sections: ["government"],
        title: "Zimbabwe government revenue, spending, debt and interest",
        h1: "Government budget",
        description:
          "What Zimbabwe's government collects and spends as a share of the economy, the budget gap, what it owes and what that debt costs.",
        guide: [
          ["National Park Fees 2026", "/essentials/park-fees"],
          ["Visas and Entry", "/essentials/visas-and-entry"],
        ],
      },
    ],
  },
  {
    name: "Energy and fuel",
    icon: '<line x1="3" x2="15" y1="22" y2="22" /> <line x1="4" x2="14" y1="9" y2="9" /> <path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" /> <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5" />',
    pages: [
      {
        slug: "fuel-and-power",
        nav: "Fuel and power",
        icon: '<line x1="3" x2="15" y1="22" y2="22" /> <line x1="4" x2="14" y1="9" y2="9" /> <path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" /> <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5" />',
        sections: ["energy"],
        title: "Zimbabwe fuel prices today and Lake Kariba's level",
        h1: "Fuel and power",
        description:
          "Today's petrol, diesel and cooking gas prices set by ZERA, in US dollars and ZiG, and how full Lake Kariba is for hydro power.",
        guide: [
          ["Transportation", "/essentials/transportation"],
          ["Travel Distances and Times", "/essentials/distances"],
          ["Lake Kariba", "/destinations/lake-kariba"],
        ],
      },
    ],
  },
  {
    name: "Places",
    icon: '<path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" /> <circle cx="12" cy="8" r="2" /> <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />',
    pages: [
      {
        slug: "provinces",
        nav: "Provinces",
        icon: '<path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0" /> <circle cx="12" cy="8" r="2" /> <path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712" />',
        sections: ["provinces"],
        title:
          "Zimbabwe's ten provinces on a map: population, poverty and more",
        h1: "Provinces",
        description:
          "A map of Zimbabwe's ten provinces, shaded by population, poverty and other measures, with links to each province in the travel guide.",
        guide: [
          ["Zimbabwe Provinces & Regions", "/destinations/provinces-regions"],
        ],
      },
      {
        slug: "weather",
        nav: "Weather now",
        icon: '<path d="M12 2v2" /> <path d="m4.93 4.93 1.41 1.41" /> <path d="M20 12h2" /> <path d="m19.07 4.93-1.41 1.41" /> <path d="M15.947 12.65a4 4 0 0 0-5.925-4.128" /> <path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" />',
        sections: ["weather"],
        title: "Weather now in Zimbabwe's provincial capitals",
        h1: "Weather now",
        description:
          "Current weather in Harare, Bulawayo, Mutare, Gweru and Zimbabwe's other provincial capitals, refreshed every 15 minutes.",
        guide: [
          ["Weather by Region", "/essentials/weather-by-region"],
          ["When to Visit Zimbabwe", "/when-to-visit"],
        ],
      },
    ],
  },
  {
    name: "About the data",
    icon: '<path d="M12 7v14" /> <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />',
    pages: [
      {
        slug: "history",
        nav: "How we got here",
        icon: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /> <path d="M3 3v5h5" /> <path d="M12 7v5l4 2" />',
        sections: ["history"],
        title: "Turning points in Zimbabwe's economy since independence",
        h1: "How we got here",
        description:
          "The dates behind the biggest swings in Zimbabwe's economy, from land reform and hyperinflation to dollarisation and the ZiG, each with its source.",
        guide: [
          ["History timeline", "/history"],
          [
            "Colonial era and independence",
            "/history/colonial-era-and-independence",
          ],
        ],
      },
      {
        slug: "other-perspectives",
        nav: "Other perspectives",
        icon: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /> <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /> <path d="M7 21h10" /> <path d="M12 3v18" /> <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />',
        sections: ["china"],
        title: "Zimbabwe's economy from ZIMSTAT and China lending research",
        h1: "Other perspectives",
        description:
          "Figures from Zimbabwe's own statistics agency and AidData's research on Chinese lending, beside the World Bank and IMF view.",
        guide: [["Research Resources", "/resources/research-resources"]],
      },
      {
        slug: "sources",
        nav: "Sources and methods",
        icon: '<path d="M12 7v14" /> <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />',
        sections: ["sources"],
        title: "Sources and methods for Zim Economy",
        h1: "Sources and methods",
        description:
          "Every source Zim Economy reads, its licence, how fresh it is, and the sources we checked but can't show yet.",
        guide: [
          ["About This Guide", "/about-this-guide"],
          ["Research Resources", "/resources/research-resources"],
        ],
      },
    ],
  },
];
export const PAGES = GROUPS.flatMap((g) =>
  g.pages.map((p) => ({ ...p, group: g.name })),
);
