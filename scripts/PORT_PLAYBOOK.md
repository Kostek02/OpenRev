# OpenRev Next.js port playbook

Copy from MakerHunt. Never invent MH-only goals on other products.

## Site ids (from `.env.sites`)

| Product | Domain | Site id |
|---------|--------|---------|
| MakerHunt | makerhunt.space | `kk4a58h4t5iy` |
| SiteFolio | sitefolio.app | `jn657jpt5b4lofi8` |
| ShipSafe Web | shipsafe.st | `hkbrjv4nyvmmtkzm` |
| ShipStreak | shipstreak.space | `owbt53b65hlmywot` |
| TimeLeak | timeleak.space | `tk7ljuqgbdk505um` |

Proxy origin: `https://openrev.kljr-dev.workers.dev`

## Files (Next apps)

| Piece | Copy from MakerHunt |
|-------|---------------------|
| Client | `src/lib/analytics/openrev.ts` (trim goals) |
| Server | `src/lib/analytics/openrev-server.ts` |
| Crawl | `src/lib/analytics/openrev-crawl.ts` |
| Events | `src/app/openrev/events/route.ts` — **never** `app/_or/` |
| Rewrites | script → Worker; `/_or/api/events` → `/openrev/events` |
| Layout | `window.openrev` queue + script + `data-api-url` + `data-domain` |
| Middleware | crawler `waitUntil` + early-return `/_or/*` + `/openrev/events` |

## Dual-run footgun

While DataFast script is present, `window.datafast` stays DF. Always call `window.openrev` (or a facade that fires **both**).

## Dual-fire at existing DF sites only

| Product | Goals |
|---------|-------|
| SiteFolio | signup, initiate_checkout, payment, identify |
| ShipSafe Web | initiate_checkout, payment (+ lead if DF has it) |
| ShipStreak | signup, login, initiate_checkout, payment, identify + challenge goals already on DF |
| TimeLeak | see_the_year, pick_identity, share_results, click_kljr |

## Checkout (Stripe products)

- Schema/route: `openrev_visitor_id` / `openrev_session_id` beside DF
- Success URL: `…?checkout=success&session_id={CHECKOUT_SESSION_ID}` via `config.buildSiteUrl`
- OpenRev Stripe webhook URL in `.env.sites` (create Stripe endpoint when CLI auth works; patch `webhookSecret` into integration)

## Vercel

```
OPENREV_PROXY_ORIGIN=https://openrev.kljr-dev.workers.dev
NEXT_PUBLIC_OPENREV_WEBSITE_ID=<id>
OPENREV_API_KEY=or_…
```

WAF bypass paths: `/_or/`, `/openrev/`

TimeLeak: `VITE_OPENREV_WEBSITE_ID` instead of NEXT_PUBLIC.

## Smoke gate

1. `POST /_or/api/events` with `x-vercel-ip-country: PL` → country non-empty
2. GPTBot UA → crawlers hit
3. `GET /api/v1/analytics/overview` 200 with `or_`
4. Checkout: success URL has `session_id={CHECKOUT_SESSION_ID}`

```bash
cd OpenRev && node scripts/openrev-ops.mjs smoke-api --site <slug>
```

## Platform harden

See [`PLATFORM.md`](./PLATFORM.md): `PUBLIC_URL` (custom domain deferred), MCP weekly smoke, DF sunset gates, boilerplate enable note, backlog.
