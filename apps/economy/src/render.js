// Builds each page of the site from page.html: its own title, description, canonical address,
// structured data, sidebar and sections, so every topic has a URL that search engines and
// people can link to. The figures themselves still come from /api/data in the browser; where
// they are already cached, a short summary is written into the page so it reads without
// JavaScript.
import { GROUPS, PAGES } from "./pages.js";

export const ORIGIN = "https://economy.travel-info.co.zw";
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const svg = (inner) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
export const urlOf = (p) => `${ORIGIN}/${p.slug}`;

export function pageFor(pathname) {
  const slug = pathname.replace(/^\/+|\/+$/g, "");
  if (slug === "index.html") return PAGES[0];
  return PAGES.find((p) => p.slug === slug) || null;
}

function nav(current) {
  return GROUPS.map(
    (g) =>
      `<nav aria-label="${esc(g.name)}" class="nav-group"><p class="nav-label">${esc(g.name)}</p>` +
      g.pages
        .map(
          (p) =>
            `<a class="nav-item" href="/${p.slug}"${p === current ? ' aria-current="page"' : ""}>${svg(p.icon)}${esc(p.nav)}</a>`,
        )
        .join("") +
      "</nav>",
  ).join("\n");
}

// Links to every topic, for the overview page.
function topicCards() {
  const cards = PAGES.slice(1)
    .map(
      (p) =>
        `<a class="card topic" href="/${p.slug}"><span class="topic-icon">${svg(p.icon)}</span><span><b>${esc(p.nav)}</b><small>${esc(p.description)}</small></span></a>`,
    )
    .join("");
  return `<section id="topics" aria-labelledby="h-topics"><div class="sec-head"><h2 id="h-topics">Explore by topic</h2><p>Each topic has its own page, with charts, the figures behind them and their sources.</p></div><div class="grid topics">${cards}</div></section>`;
}

// Links from each page to the travel guide pages on the same subject, so a reader can go from the
// figures to what they mean for a trip, and search engines see the two sites as one body of work.
const GUIDE_ORIGIN = "https://www.travel-info.co.zw";
function guideLinks(page) {
  if (!page.guide || !page.guide.length) return "";
  const cards = page.guide
    .map(
      ([name, path]) =>
        `<a class="card topic" href="${GUIDE_ORIGIN}${path}"><span><b>${esc(name)}</b><small>In the Zimbabwe travel guide</small></span></a>`,
    )
    .join("");
  return `<section id="guide" aria-labelledby="h-guide"><div class="sec-head"><h2 id="h-guide">In the travel guide</h2><p>What these figures mean if you're visiting Zimbabwe, from the Zimbabwe Travel Information guide.</p></div><div class="grid topics">${cards}</div></section>`;
}

// What a page holds, as schema.org data: the page itself, and a Dataset for each source's series.
const DATASETS = {
  compare: [
    [
      "Zimbabwe GDP growth, inflation and debt",
      "World Bank, IMF and ZIMSTAT",
      "https://data.worldbank.org/country/zimbabwe",
    ],
  ],
  region: [
    [
      "Zimbabwe and neighbours, World Development Indicators",
      "World Bank",
      "https://data.worldbank.org",
    ],
  ],
  fx: [
    [
      "Official ZiG exchange rate",
      "Reserve Bank of Zimbabwe",
      "https://www.rbz.co.zw/index.php/research/markets/exchange-rates",
    ],
  ],
  trade: [
    [
      "Zimbabwe trade by partner country",
      "International Monetary Fund",
      "https://data.imf.org/en/datasets/IMF.STA:IMTS",
    ],
  ],
  mining: [
    [
      "Zimbabwe mineral production",
      "U.S. Geological Survey",
      "https://www.usgs.gov/centers/national-minerals-information-center/africa-and-middle-east",
    ],
    [
      "Ores and metals share of merchandise exports",
      "World Bank",
      "https://data.worldbank.org/indicator/TX.VAL.MMTL.ZS.UN",
    ],
  ],
  farming: [
    [
      "Zimbabwe cereal production and agriculture share of GDP",
      "World Bank",
      "https://data.worldbank.org/indicator/AG.PRD.CREL.MT?locations=ZW",
    ],
  ],
  money: [
    [
      "Zimbabwe bank lending and deposit rates and money supply, monthly",
      "Reserve Bank of Zimbabwe",
      "https://www.rbz.co.zw/index.php/research/markets/interest-rates",
    ],
    [
      "Zimbabwe lending rate, deposit rate and broad money",
      "World Bank",
      "https://data.worldbank.org/indicator/FR.INR.LEND?locations=ZW",
    ],
  ],
  tourism: [
    [
      "Zimbabwe international tourism arrivals, receipts and expenditure",
      "World Bank (from UN Tourism)",
      "https://data.worldbank.org/indicator/ST.INT.ARVL?locations=ZW",
    ],
  ],
  cost_of_living: [
    [
      "Zimbabwe poverty datum lines",
      "Zimbabwe National Statistics Agency",
      "https://www.zimstat.co.zw/poverty-datum-line/",
    ],
  ],
  government: [
    [
      "Zimbabwe general government revenue, expenditure and balance",
      "International Monetary Fund",
      "https://www.imf.org/external/datamapper/profile/ZWE",
    ],
    [
      "Zimbabwe interest payments, % of revenue",
      "World Bank",
      "https://data.worldbank.org/indicator/GC.XPN.INTP.RV.ZS?locations=ZW",
    ],
  ],
  energy: [
    [
      "Zimbabwe fuel prices",
      "Zimbabwe Energy Regulatory Authority",
      "https://www.zera.co.zw/",
    ],
    [
      "Lake Kariba water level",
      "Zambezi River Authority",
      "https://www.zambezira.org/hydrology/lake-levels",
    ],
  ],
  flows: [
    [
      "Zimbabwe tourism, remittances and foreign investment",
      "World Bank and ZIMSTAT",
      "https://data.worldbank.org/country/zimbabwe",
    ],
  ],
};
function jsonLd(page, modified) {
  const graph = [
    {
      "@type": "WebSite",
      "@id": ORIGIN + "/#site",
      name: "Zim Economy",
      url: ORIGIN + "/",
      publisher: {
        "@type": "Organization",
        name: "Nyuchi Web Services",
        url: "https://nyuchi.com",
      },
      inLanguage: "en",
    },
    {
      "@type": "WebPage",
      "@id": urlOf(page),
      url: urlOf(page),
      name: page.title,
      description: page.description,
      isPartOf: { "@id": ORIGIN + "/#site" },
      dateModified: modified,
    },
  ];
  for (const s of page.sections)
    for (const [name, creator, url] of DATASETS[s] || [])
      graph.push({
        "@type": "Dataset",
        name,
        description: page.description,
        url: urlOf(page),
        sameAs: url,
        creator: { "@type": "Organization", name: creator },
        spatialCoverage: { "@type": "Place", name: "Zimbabwe" },
        isAccessibleForFree: true,
        license: ORIGIN + "/sources",
        dateModified: modified,
        distribution: {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: ORIGIN + "/api/data",
        },
      });
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");
}

// A few sentences with the page's main figures, from the cached data, for readers and crawlers
// that don't run JavaScript. The live page replaces nothing here; it sits under the heading.
const bn = (v) => "US$" + (v / 1e9).toFixed(1) + "bn";

// The page's opening line, written on the server, shows each figure the way its
// card does below it (page.html's UNIT_FMT), not as a raw number.
const num = (v, d) =>
  v.toLocaleString("en", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
const UNIT_FMT = {
  kg: (v) => num(v / 1000, 1) + " t",
  t: (v) =>
    v >= 1e6 ? num(v / 1e6, 2) + "m t" : num(v / 1000, v < 1e5 ? 1 : 0) + "k t",
  kt: (v) => num(v / 1000, 2) + "m t",
  carats: (v) => num(v / 1e6, 2) + "m ct",
  pct: (v) => num(v, 1) + "%",
  m: (v) => num(v, 2) + " m",
  usd: (v) => "US$" + num(v, 2),
  zwg: (v) => "ZiG " + num(v, 2),
  zwgk: (v) => "ZiG " + num(v / 1e6, 1) + "bn",
  usd_bn: (v) => "US$" + num(v, 2) + "bn",
  count_m: (v) => num(v, 2) + "m",
  num: (v) => num(v, 2),
};
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
// "2026-11" reads as "in November 2026", "2026-09-22" as "on 22 September 2026".
const periodText = (p) => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(p));
  if (!m) return "in " + p;
  const month = MONTHS[Number(m[2]) - 1];
  return m[3] ? `on ${Number(m[3])} ${month} ${m[1]}` : `in ${month} ${m[1]}`;
};
const figure = (s) => (UNIT_FMT[s.fmt] || UNIT_FMT.num)(s.latest.value);
function summary(page, d) {
  if (!d) return "";
  const out = [];
  try {
    if (page.slug === "trade" && d.trade && d.trade.ok) {
      const t = d.trade;
      out.push(
        `In ${t.year}, Zimbabwe's biggest trading partners were ` +
          t.top
            .slice(0, 5)
            .map((p) => `${p.partner_name} (${bn(p.total_usd)})`)
            .join(", ") +
          ", by exports plus imports.",
      );
    }
    const topic = page.sections.find((s) => d.topics && d.topics[s]);
    if (topic && d.topics[topic].ok && page.slug !== "mining") {
      const lines = d.topics[topic].series
        .filter((s) => s.latest)
        .slice(0, 3)
        .map((s) => `${s.title}: ${figure(s)} ${periodText(s.latest.period)}`);
      if (lines.length) out.push(lines.join(". ") + ".");
    }
    const mining = d.topics && d.topics.mining;
    if (page.slug === "mining" && mining && mining.ok) {
      const g = mining.series.find((s) => s.id === "mining_gold");
      if (g && g.latest)
        out.push(
          `Zimbabwe produced ${(g.latest.value / 1000).toFixed(1)} tonnes of gold in ${g.latest.year}, according to the US Geological Survey.`,
        );
    }
    if (page.slug === "" || page.slug === "growth") {
      if (d.zimstatCpi)
        out.push(
          `Annual inflation in ZiG prices was ${d.zimstatCpi.zwg.yoy}% in ${d.zimstatCpi.month}, and ${d.zimstatCpi.usd.yoy}% in US dollar prices, according to ZIMSTAT.`,
        );
    }
  } catch {
    return "";
  }
  return out.length
    ? `<p class="ssr-summary">${out.map(esc).join(" ")}</p>`
    : "";
}

export function renderPage(template, page, data) {
  const modified = (data && data.fetchedAt) || new Date().toISOString();
  let html = template;
  const head = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}" />`,
    `<link rel="canonical" href="${urlOf(page)}" />`,
    `<meta property="og:site_name" content="Zim Economy" />`,
    `<meta property="og:title" content="${esc(page.title)}" />`,
    `<meta property="og:description" content="${esc(page.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${urlOf(page)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(page.title)}" />`,
    `<meta name="twitter:description" content="${esc(page.description)}" />`,
    `<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt" />`,
    `<script type="application/ld+json">${jsonLd(page, modified)}</script>`,
  ].join("\n    ");
  // Replace the template's own head block (between the markers) with this page's.
  html = html.replace(/<!--head:start-->[\s\S]*?<!--head:end-->/, head);
  html = html.replace(
    '<html lang="en">',
    `<html lang="en" data-page="${page.slug || "overview"}"${page.sections.length === 1 && page.slug ? ' class="solo"' : ""}>`,
  );
  html = html.replace(/<!--nav:start-->[\s\S]*?<!--nav:end-->/, nav(page));
  // Keep only this page's sections.
  html = html.replace(
    /\s*<section\s+id="([\w-]+)"[\s\S]*?<\/section>/g,
    (m, id) => (page.sections.includes(id) ? m : ""),
  );
  if (page.slug) {
    const headBlock = `<div class="page-head"><span class="eyebrow">${esc(page.group)}</span><h1 id="h-page">${esc(page.nav)}</h1><p class="lede">${esc(page.description)}</p>${summary(page, data)}<p class="meta-line" id="fetched" aria-live="polite">Loading live data…</p></div>`;
    html = html.replace(
      '<div id="embedBox"></div>',
      `<div id="embedBox"></div>\n${headBlock}`,
    );
  } else {
    html = html.replace(
      '<p class="meta-line" id="fetched"',
      `${summary(page, data)}<p class="meta-line" id="fetched"`,
    );
    html = html.replace(
      /(<section\s+id="overview"[\s\S]*?<\/section>)/,
      `$1\n${topicCards()}`,
    );
  }
  html = html.replace("</main>", `${guideLinks(page)}\n        </main>`);
  return html;
}

export function sitemap(modified) {
  const day = modified.slice(0, 10);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    PAGES.map(
      (p) =>
        `  <url><loc>${urlOf(p)}</loc><lastmod>${day}</lastmod><changefreq>daily</changefreq><priority>${p.slug ? "0.8" : "1.0"}</priority></url>`,
    ).join("\n") +
    "\n</urlset>\n"
  );
}

export const ROBOTS = `# Zim Economy welcomes search engines and AI crawlers.
User-agent: *
Allow: /
Disallow: /maps/

User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: CCBot
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${ORIGIN}/sitemap.xml
`;

export function llms() {
  return (
    `# Zim Economy\n\n> Zimbabwe's economy in open data, from economy.travel-info.co.zw: growth, inflation, the official ZiG exchange rate, trade with partner countries, mining output, tourism and money flows, provinces and weather. Every figure names its source, its licence and the period it covers. Built by Nyuchi Web Services as part of Zimbabwe Travel Information.\n\n` +
    GROUPS.map(
      (g) =>
        `## ${g.name}\n\n` +
        g.pages
          .map((p) => `- [${p.nav}](${urlOf(p)}): ${p.description}`)
          .join("\n"),
    ).join("\n\n") +
    `\n\n## Data\n\n- [All figures as JSON](${ORIGIN}/api/data): the data behind every page, with sources.\n- [Zimbabwe Travel Information](https://www.travel-info.co.zw): the travel guide this site belongs to.\n\n## Notes\n\n- Figures from the IMF are shown with attribution; the IMF's terms don't allow them to be used to train AI models.\n- Mineral output comes from the US Geological Survey (public domain) and runs two to three years behind.\n`
  );
}
