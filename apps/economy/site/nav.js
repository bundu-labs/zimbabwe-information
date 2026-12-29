// The menus, as data. The sidebar and the search panel list every page in src/pages.js; the header
// and the phone menu carry the few that people open most.
import { GROUPS } from "../src/pages.js";

export const GUIDE_ORIGIN = "https://www.travel-info.co.zw";
const guide = (label, path, icon, description) => ({
  label,
  href: GUIDE_ORIGIN + path,
  icon,
  description,
});

export const pageGroups = GROUPS.map((g) => ({
  // The first group is the home page alone, so it needs no name above it.
  label: g.name === "Overview" ? undefined : g.name,
  items: g.pages.map((p) => ({
    label: p.menu ?? p.nav,
    href: `/${p.slug}`,
    icon: p.icon,
    description: p.description,
  })),
}));

export const guideGroup = {
  label: "Zimbabwe travel guide",
  items: [
    guide("Travel guide home", "/introduction", "home"),
    guide(
      "Money and currency",
      "/essentials/currency-and-money",
      "credit-card",
    ),
    guide("Provinces and regions", "/destinations/provinces-regions", "map"),
    guide("Weather by region", "/essentials/weather-by-region", "sun"),
    guide("Business travel", "/planning/business-travel", "briefcase"),
    guide("Visas and entry", "/essentials/visas-and-entry", "ticket"),
    guide("Travel advice", "/essentials/travel-advice", "shield-check"),
  ],
};

export const sections = [
  { label: "Growth", href: "/growth" },
  { label: "Rates", href: "/exchange-rates" },
  { label: "Trade", href: "/trade" },
  { label: "Fuel", href: "/fuel-and-power" },
];

// Four places in the pill and a fifth beside it. Names of nine letters or fewer fit every phone.
export const phoneMenu = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Rates", href: "/exchange-rates", icon: "banknote" },
  { label: "Fuel", href: "/fuel-and-power", icon: "fuel" },
  { label: "Trade", href: "/trade", icon: "arrows-left-right" },
  { label: "Weather now", href: "/weather", icon: "cloud-sun" },
];

export const footerLinks = [
  { label: "Zimbabwe travel guide", href: GUIDE_ORIGIN + "/introduction" },
  { label: "FAQ", href: GUIDE_ORIGIN + "/faq" },
  { label: "About this guide", href: GUIDE_ORIGIN + "/about-this-guide" },
  { label: "Sources and methods", href: "/sources" },
  { label: "Use the data", href: "/sources#figures" },
  { label: "All figures as JSON", href: "/api/data" },
];
