# Edge Worker (`travel-info-edge`)

Serves `www.travel-info.co.zw` from Mintlify and adds structured data (JSON-LD) to every page. Mintlify strips `<script>` from MDX, so this is the only way to publish FAQ, place and author markup (issue #66).

## What it adds

- **Every page:** the organisation's `sameAs` links and contact point, merged into the Organization node Mintlify already emits.
- **Pages with a byline:** the author (Bryan Fawcett) and publish date on the page's Article.
- **Destination and heritage pages with a map:** a `TouristDestination` with coordinates.
- **Pages with an FAQ section, and `/faq`:** a `FAQPage` built from the accordions.

## Updating the data

The data lives in `schema.json`, generated from the site's pages. After changing FAQs, maps or bylines, regenerate it from the repo root and commit the result:

```bash
node apps/edge/scripts/build-schema.mjs
npx vp check --fix apps/edge
```

The Worker reads `schema.json` from `main` on GitHub and caches it for an hour, so a merged update reaches the site without a redeploy.

## How it routes

It follows Mintlify's Cloudflare Worker guide: requests go to `zimbabwe-travel-info.mintlify.site` with `X-Forwarded-Host: www.travel-info.co.zw`. `/.well-known/acme-challenge/*` and `/.well-known/vercel/*` pass straight through to the origin so Mintlify's certificate renewals and domain checks keep working.

## Rolling back

1. Delete the `www.travel-info.co.zw/*` route on the Worker.
2. Set the `www` CNAME (`cname.mintlify.builders`) back to DNS only (grey cloud).

The site then goes straight to Mintlify again, as before.
