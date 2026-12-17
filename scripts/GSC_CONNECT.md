# Google Search Console → OpenRev (wave-1)

Connect once so keyword → estimated revenue lives next to product goals.

## Why Firebase SAs

Reuse each product’s Firebase Admin service account (already in `.env`):

| Site | SA email | Enable API |
|------|----------|------------|
| SiteFolio | `firebase-adminsdk-fbsvc@sitefolio-app.iam.gserviceaccount.com` | [Enable Search Console API](https://console.developers.google.com/apis/api/searchconsole.googleapis.com/overview?project=sitefolio-app) |
| MakerHunt | `firebase-adminsdk-fbsvc@maker-wall.iam.gserviceaccount.com` | [Enable](https://console.developers.google.com/apis/api/searchconsole.googleapis.com/overview?project=maker-wall) |
| ShipSafe Web | `firebase-adminsdk-fbsvc@shipsafest.iam.gserviceaccount.com` | [Enable](https://console.developers.google.com/apis/api/searchconsole.googleapis.com/overview?project=shipsafest) |
| ShipStreak | `firebase-adminsdk-fbsvc@ship-streak.iam.gserviceaccount.com` | [Enable](https://console.developers.google.com/apis/api/searchconsole.googleapis.com/overview?project=ship-streak) |
| TimeLeak | use MakerHunt/`maker-wall` or the TimeLeak Firebase project SA | Enable on that project |

## Human steps (≈10 min, once)

For each property in [Search Console](https://search.google.com/search-console):

1. Enable the Search Console API link above for that GCP project.
2. **Settings → Users and permissions → Add user** → paste the SA email → **Restricted**.
3. Run wire:

```bash
cd /Users/kl/Desktop/Coding/OpenRev
node scripts/openrev-ops.mjs gsc-sa --site sitefolio --env /Users/kl/Desktop/Coding/SiteFolio-app/.env.local
node scripts/openrev-ops.mjs gsc-sa --site makerhunt --env /Users/kl/Desktop/Coding/MakerHunt/.env.local
node scripts/openrev-ops.mjs gsc-sa --site shipsafe-web --env /Users/kl/Desktop/Coding/ShipSafe.st_Web/.env
node scripts/openrev-ops.mjs gsc-sa --site shipstreak --env /Users/kl/Desktop/Coding/ShipStreak/.env
# TimeLeak: same pattern once SA is a GSC user on timeleak.space
```

`gsc-sa` builds the SA JSON from `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`, encrypts into D1 `search_console`. Worker cron (`*/10`) backfills; dashboard Settings → Search Console can force sync when you have a session.

**Force seed without dashboard** (agent/ops):

```bash
node scripts/openrev-ops.mjs gsc-sync --site makerhunt --env /Users/kl/Desktop/Coding/MakerHunt/.env.local --days 14
# same for sitefolio / shipsafe-web / shipstreak
```

## Status (2026-12-17)

All four wave-1 properties connected (`sc-domain:…`). Forced `gsc-sync` seeded 14d keyword rows (MH heaviest).

**Footgun fixed:** `gsc-sa` must store `token_uri: https://oauth2.googleapis.com/token` on the SA JSON. Without it, Worker sync fails with `Invalid URL: undefined`. Re-run `gsc-sa` after pulling ops script if you reconnect.

**Full** GSC permission also unlocks outside OpenRev (ops, not the dashboard):

| API | Use |
|-----|-----|
| Sitemaps list/submit | Ensure `/sitemap.xml` is submitted (done for SiteFolio / ShipSafe / ShipStreak; MH www already in) |
| URL Inspection | Sample index/coverage for key URLs (quota-limited; not a full crawl) |

Not available via API: “Request indexing” bulk, live URL test, fixing MH’s 39 sitemap warnings (GSC UI / content). OpenRev itself stays read-only (`webmasters.readonly`) for revenue estimates.
