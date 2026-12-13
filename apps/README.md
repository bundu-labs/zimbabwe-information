# /apps

This directory contains the other apps in the Zimbabwe Information Platform monorepo.

| App         | Domain                    | Repo                | Status                             |
| ----------- | ------------------------- | ------------------- | ---------------------------------- |
| `travel/`   | travel.mukoko.com         | nyuchitech/zti-app  | Next.js 15, App Router             |
| `barstool/` | barstool.mukoko.com       | nyuchitech/barstool | Next.js 15, App Router             |
| `api/`      | api.travel-info.co.zw     | this repo           | Cloudflare Worker, D1, OpenAPI 3.1 |
| `economy/`  | economy.travel-info.co.zw | this repo           | Cloudflare Worker dashboard        |

All apps share:

- **Database**: Supabase `mukoko_platform_cloud` (`tdcpuzqyoodrdsxldgsh`)
- **Auth**: Supabase Auth (shared Mukoko identity — one login, all apps)
- **Design system**: Nyuchi Design Portal (`https://design.nyuchi.com`)
- **Maps**: MapLibre GL JS on OpenStreetMap vector tiles

The Mintlify documentation site (travel-info.co.zw) lives at the repo root.

Business listings, places and verification live on Mukoko Kweli (kweli.mukoko.com), which absorbed business.mukoko.com.

## Cloudflare Worker apps

`api/` and `economy/` are Cloudflare Workers in the Nyuchi Web Services account. Each deploys through its own Cloudflare Workers Builds project, which watches only its own folder, so travel content changes never redeploy them. GitHub Actions in `.github/workflows/apps.yml` checks and bundles each app only when its folder changes. Mintlify ignores `apps/` (see `.mintignore`).
