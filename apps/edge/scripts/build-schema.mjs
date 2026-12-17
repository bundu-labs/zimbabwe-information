// Builds apps/edge/schema.json: the JSON-LD the edge Worker adds to each page.
// Mintlify strips <script> from MDX, so structured data that Mintlify does not
// emit itself (FAQPage, TouristDestination, article authors, the organisation's
// sameAs and contact point) is generated here from the site's own content.
//
// Run from the repo root: node apps/edge/scripts/build-schema.mjs
// With --check it writes nothing and exits 1 if schema.json is out of date.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const SITE = "https://www.travel-info.co.zw";
const ORG_ID = `${SITE}/#organization`;
const AUTHOR = {
  "@type": "Person",
  "@id": `${SITE}/about-this-guide#bryan-fawcett`,
  name: "Bryan Fawcett",
  url: `${SITE}/about-this-guide`,
};

const docs = JSON.parse(readFileSync("docs.json", "utf8"));

// Every page listed in the navigation.
const pages = [];
const walk = (x) => {
  if (typeof x === "string") pages.push(x);
  else if (Array.isArray(x)) x.forEach(walk);
  else if (x && typeof x === "object") Object.values(x).forEach(walk);
};
walk(docs.navigation);

// Minimal frontmatter reader: `key: value`, quoted values and folded (>-) blocks.
function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  const out = {};
  if (!m) return out;
  const lines = m[1].split("\n");
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^'?([A-Za-z:_-]+)'?:\s*(.*)$/);
    if (!kv) continue;
    let [, key, value] = kv;
    if (/^[>|]-?$/.test(value)) {
      const block = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1]))
        block.push(lines[++i].trim());
      value = block.join(" ");
    } else {
      value = value
        .replace(/^'(.*)'$/, (_, v) => v.replace(/''/g, "'"))
        .replace(/^"(.*)"$/, "$1");
    }
    out[key] = value;
  }
  return out;
}

// Markdown to plain text, for FAQ answers.
const plain = (s) =>
  s
    .replace(/\n\s*[-*]\s+/g, "; ")
    .replace(/:\s*;\s*/g, ": ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();

function faqs(body, wholePage) {
  let scope = body;
  if (!wholePage) {
    const h = body.match(/^## .*(FAQ|Frequently).*$/im);
    if (!h) return [];
    const rest = body.slice(h.index + h[0].length);
    const next = rest.search(/^## /m);
    scope = next === -1 ? rest : rest.slice(0, next);
  }
  const items = [];
  const re = /<Accordion\s+title="([^"]+)"[^>]*>([\s\S]*?)<\/Accordion>/g;
  let m;
  while ((m = re.exec(scope))) {
    const answer = plain(m[2]);
    if (answer)
      items.push({
        "@type": "Question",
        name: m[1],
        acceptedAnswer: { "@type": "Answer", text: answer },
      });
  }
  return items;
}

const schema = {};
for (const page of pages) {
  const file = `${page}.mdx`;
  if (!existsSync(file)) continue;
  const text = readFileSync(file, "utf8");
  const fm = frontmatter(text);
  const path = `/${page}`;
  const url = `${SITE}${path}`;
  const nodes = [];

  const article = { "@type": "Article", "@id": `${url}#article` };
  if (/Written by \[Bryan Fawcett\]/.test(text))
    article.author = { "@id": AUTHOR["@id"] };
  if (fm["article:published_time"])
    article.datePublished = fm["article:published_time"];

  const map = text.match(
    /<LocationMap\s+lat=\{(-?[\d.]+)\}\s+lng=\{(-?[\d.]+)\}/,
  );
  if (
    map &&
    /^(destinations|heritage|historic|scenic|geological|rock-art|wildlife)\//.test(
      page,
    )
  ) {
    const place = {
      "@type": "TouristDestination",
      "@id": `${url}#place`,
      name: fm.sidebarTitle || fm.title?.split(":")[0] || page,
      description: fm.description,
      url,
      geo: {
        "@type": "GeoCoordinates",
        latitude: Number(map[1]),
        longitude: Number(map[2]),
      },
      containedInPlace: { "@type": "Country", name: "Zimbabwe" },
    };
    nodes.push(place);
    article.about = { "@id": place["@id"] };
  }

  const qa = faqs(text, page === "faq");
  if (qa.length)
    nodes.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      url,
      mainEntity: qa,
    });

  if (article.author || article.datePublished || article.about)
    nodes.push(article);
  if (article.author) nodes.push(AUTHOR);
  if (nodes.length) schema[path] = nodes;
}

// Added to every page: fills in the organisation node Mintlify emits.
const sd = docs.seo?.structuredData ?? {};
const org = {
  "@type": "Organization",
  "@id": ORG_ID,
  name: "Zimbabwe Travel Information",
  url: SITE,
  ...(sd.sameAs ? { sameAs: sd.sameAs } : {}),
  ...(sd.contactPoint ? { contactPoint: { ...sd.contactPoint } } : {}),
};

const OUT = "apps/edge/schema.json";
const built = { organization: org, pages: schema };
if (process.argv.includes("--check")) {
  // Compare the data, not the text: the file is formatted by vp fmt.
  const current = existsSync(OUT) ? readFileSync(OUT, "utf8") : "{}";
  if (JSON.stringify(JSON.parse(current)) !== JSON.stringify(built)) {
    console.error(
      "apps/edge/schema.json is out of date. Run: node apps/edge/scripts/build-schema.mjs && npx vp check --fix apps/edge",
    );
    process.exit(1);
  }
  console.log("apps/edge/schema.json is up to date.");
  process.exit(0);
}
writeFileSync(OUT, JSON.stringify(built, null, 2) + "\n");
const faqCount = Object.values(schema)
  .flat()
  .filter((n) => n["@type"] === "FAQPage").length;
const placeCount = Object.values(schema)
  .flat()
  .filter((n) => n["@type"] === "TouristDestination").length;
console.log(
  `pages ${Object.keys(schema).length}, FAQ pages ${faqCount}, places ${placeCount}`,
);
