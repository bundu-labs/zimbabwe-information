// What each built page needs from the Worker: its figures in words and tables (figures.js), so a
// page reads without JavaScript, its structured data, and the site's sitemap, robots.txt and
// llms.txt. The pages themselves are built by Astro from site/, inside Mzizi's app shell; the
// charts still load from /api/data in the browser.
import { GROUPS, PAGES } from "./pages.js";
import {
  answerHtml,
  CONTACT,
  dataUseHtml,
  datasets,
  describe,
  esc,
  eventsHtml,
  figuresHtml,
  OPEN_FILES,
  ORIGIN,
} from "./figures.js";

// The picture a shared link shows, 1200 by 630 (public/zim-economy-share.png).
export const SHARE_IMAGE = "/zim-economy-share.png";
export { ORIGIN };
export const urlOf = (p) => `${ORIGIN}/${p.slug}`;

export function pageFor(pathname) {
  const slug = pathname.replace(/^\/+|\/+$/g, "");
  if (slug === "index.html") return PAGES[0];
  return PAGES.find((p) => p.slug === slug) || null;
}

// What a page holds, as schema.org data: the page, where it sits in the site, and one Dataset per
// publisher with the figures the page shows (datasets in figures.js).
function jsonLd(page, figures, described) {
  const site = ORIGIN + "/#site";
  const graph = [
    {
      "@type": "WebSite",
      "@id": site,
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
      isPartOf: { "@id": site },
      primaryImageOfPage: ORIGIN + SHARE_IMAGE,
      inLanguage: "en",
      ...(figures ? { dateModified: figures.readAt } : {}),
    },
  ];
  if (page.slug)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        ["Zim Economy", ORIGIN + "/"],
        [page.h1, urlOf(page)],
      ].map(([name, item], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item,
      })),
    });
  graph.push(...datasets(page, described));
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  }).replace(/</g, "\\u003c");
}

// What search results and shared links say about a page: its own first answer, with the figure and
// its date, where that fits; otherwise the page's standing description. The overview covers too
// much for one figure to stand for it, and a search result would keep old weather for days.
const STANDING = new Set(["", "weather"]);
function describePage(page, described) {
  const first = described && described.answer[0];
  return first && first.length <= 175 && !STANDING.has(page.slug)
    ? first
    : page.description;
}

// What the Worker writes into a built page when it is asked for: the page's description, its
// structured data, the answer under its heading, its table of figures, and whether this reader
// keeps the sidebar collapsed. Each marker is put there by site/pages/[...slug].astro.
export const MARK = {
  jsonLd: "<!--live:json-ld-->",
  summary: "<!--live:summary-->",
  figures: "<!--live:figures-->",
  description: "live-description",
};
const EVENT_LIST = '<ol id="events"></ol>';
export function fillPage(html, page, figures, { collapsed = false } = {}) {
  const described = describe(page.slug, figures);
  // A function as the replacement, so a "$" in the figures is never read as a pattern.
  html = html
    .replaceAll(MARK.description, () => esc(describePage(page, described)))
    .replace(
      MARK.jsonLd,
      () =>
        `<script type="application/ld+json">${jsonLd(page, figures, described)}</script>`,
    )
    .replace(MARK.summary, () => answerHtml(described))
    .replace(MARK.figures, () =>
      page.slug === "sources" ? dataUseHtml() : figuresHtml(described),
    )
    .replace(EVENT_LIST, () => `<ol id="events">${eventsHtml()}</ol>`);
  if (described)
    html = html.replace(
      "Loading live data…",
      "The latest figures are in the table on this page. The charts load in your browser.",
    );
  return collapsed
    ? html.replace("data-shell-collapse", "data-shell-collapse checked")
    : html;
}

// dates: the day of the newest figure, for the pages whose figures change from day to day. The
// others carry no date, because a date that isn't the page's own is worse than none.
export function sitemap(dates = {}) {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    PAGES.map(
      (p) =>
        `  <url><loc>${urlOf(p)}</loc>${dates[p.slug] ? `<lastmod>${dates[p.slug]}</lastmod>` : ""}</url>`,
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

// figures: the overview's, so the file itself answers the commonest questions.
export function llms(figures) {
  const now = describe("", figures);
  return (
    `# Zim Economy\n\n> Zimbabwe's economy in open data, from economy.travel-info.co.zw: growth, inflation, the official ZiG exchange rate, trade with partner countries, mining output, tourism and money flows, provinces and weather. Every page gives its latest figures as text, each with its date and source. Built by Nyuchi Web Services as part of Zimbabwe Travel Information.\n\n` +
    (now
      ? `## Latest figures\n\n${now.answer.map((a) => `- ${a}`).join("\n")}\n\n`
      : "") +
    GROUPS.map(
      (g) =>
        `## ${g.name}\n\n` +
        g.pages
          .map((p) => `- [${p.nav}](${urlOf(p)}): ${p.description}`)
          .join("\n"),
    ).join("\n\n") +
    `\n\n## Downloads\n\nFull histories in CSV, from the World Bank (CC BY 4.0) and the US Geological Survey (public domain). The source and licence are on every row.\n\n` +
    Object.entries(OPEN_FILES)
      .map(([id, title]) => `- [${title}](${ORIGIN}/data/${id}.csv)`)
      .join("\n") +
    `\n\n## Using the data\n\n- Quote any figure with its source and date, and link to the page it is on.\n- [What each publisher allows](${ORIGIN}/sources#figures): licences, conditions and where to take the figures.\n- [Free data API](https://api.travel-info.co.zw/docs): every series here but fuel prices, as JSON or CSV, no key needed. It adds the Reserve Bank's daily ZiG rates, monthly inflation and interest rates, IMF figures, trade by partner country and the provinces.\n- For regular data or anything not listed here, write to ${CONTACT}.\n- The IMF's terms don't allow its figures to be used to train large language models without its permission (copyright@imf.org).\n- Mineral output comes from the US Geological Survey and runs two to three years behind.\n- [Zimbabwe Travel Information](https://www.travel-info.co.zw): the travel guide this site belongs to.\n`
  );
}
