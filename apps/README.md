# /apps

This directory contains the other apps in the Zimbabwe Information Platform monorepo.

| App        | Domain                      | Status                                       |
| ---------- | --------------------------- | -------------------------------------------- |
| `api/`     | `api.travel-info.co.zw`     | Cloudflare Worker, D1, OpenAPI 3.1           |
| `economy/` | `economy.travel-info.co.zw` | Cloudflare Worker dashboard                  |
| `edge/`    | `www.travel-info.co.zw`     | Cloudflare Worker in front of Mintlify (SEO) |

Data comes from the Nyuchi API. None of these apps uses Supabase.

The Mintlify documentation site (travel-info.co.zw) lives at the repo root.

Business listings, places and verification live on Mukoko Kweli (kweli.mukoko.com), which absorbed business.mukoko.com.

## Cloudflare Worker apps

`api/`, `economy/` and `edge/` are Cloudflare Workers in the Nyuchi Web Services account. Each deploys through its own Cloudflare Workers Builds project, which watches only its own folder, so travel content changes never redeploy them. GitHub Actions in `.github/workflows/apps.yml` checks and bundles `api/` and `economy/` only when their folders change, and `.github/workflows/edge-schema.yml` checks that `edge/schema.json` matches the pages. Mintlify ignores `apps/` (see `.mintignore`).
