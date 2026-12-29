// The site's pages, grouped as the sidebar shows them. Each page lists the sections of
// site/content.html it keeps, and guide lists its related pages in the travel guide. An icon is a
// name from Mzizi's own set (@bundu/ui's Icon.astro); the build fails on a name it doesn't have.
// menu is a shorter name for the sidebar, for a page whose own name doesn't fit there.
export const GROUPS = [
  {
    name: "Overview",
    pages: [
      {
        slug: "",
        nav: "Overview",
        icon: "dashboard",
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
    pages: [
      {
        slug: "growth",
        nav: "Growth and inflation",
        icon: "trending-up",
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
        menu: "Neighbours",
        icon: "globe",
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
        icon: "basket",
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
    pages: [
      {
        slug: "tourism",
        nav: "Travel and tourism",
        icon: "compass",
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
    pages: [
      {
        slug: "exchange-rates",
        nav: "Exchange rates",
        icon: "banknote",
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
        icon: "coins",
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
    pages: [
      {
        slug: "trade",
        nav: "Trade partners",
        icon: "arrows-left-right",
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
        icon: "pickaxe",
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
        icon: "wallet",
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
    pages: [
      {
        slug: "farming",
        nav: "Harvests and farming",
        icon: "wheat",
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
    pages: [
      {
        slug: "budget",
        nav: "Government budget",
        icon: "landmark",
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
    pages: [
      {
        slug: "fuel-and-power",
        nav: "Fuel and power",
        icon: "fuel",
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
    pages: [
      {
        slug: "provinces",
        nav: "Provinces",
        icon: "map-pin",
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
        icon: "cloud-sun",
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
    pages: [
      {
        slug: "history",
        nav: "How we got here",
        icon: "history",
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
        icon: "scale",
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
        icon: "book-open",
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
