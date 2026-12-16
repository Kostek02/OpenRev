# OpenRev platform harden (P8)

Worker: `https://openrev.kljr-dev.workers.dev`  
Ops: `node scripts/openrev-ops.mjs …`

## PUBLIC_URL

**Current:** `PUBLIC_URL=https://openrev.kljr-dev.workers.dev` in `wrangler.jsonc` vars.

**Custom domain deferred:** `analytics.kljr.dev` is not registered on Vercel/DNS yet. When ready:

1. Point `analytics.kljr.dev` → Worker custom domain (Cloudflare)
2. Set `vars.PUBLIC_URL` to `https://analytics.kljr.dev`
3. Redeploy Worker
4. Update Stripe webhook + alert link expectations

Until then, alert/webhook URLs use `*.workers.dev` (fine for wave 1).

## Cursor MCP habit

Weekly (or after provision changes):

```bash
# Account token ort_ in MCP / env — list websites + smoke
cd /Users/kl/Desktop/Coding/OpenRev
node scripts/openrev-ops.mjs smoke-api --site makerhunt
node scripts/openrev-ops.mjs smoke-api --site sitefolio
node scripts/openrev-ops.mjs smoke-api --site shipsafe-web
node scripts/openrev-ops.mjs smoke-api --site shipstreak
node scripts/openrev-ops.mjs smoke-api --site timeleak
```

Keep `ort_` (account) for MCP list; per-site `or_` stays on Vercel only.

## DF sunset gates (per site, after ~7d dual-run)

Do **not** remove DataFast until that site passes:

1. Fresh visit → country/city non-empty (geo proxy)
2. Goals visible in OpenRev (product-specific set)
3. Crawlers ≥1 hit
4. Checkout products: Stripe metadata `openrev_visitor_id` + payment attributed
5. Revenue/goal counts ≈ DataFast for the dual-run window

| Site | Repo doc |
|------|----------|
| MakerHunt | `MakerHunt/dev_docs/openrev.md` |
| SiteFolio | `SiteFolio-app/dev_docs/openrev.md` |
| ShipSafe Web | `ShipSafe.st_Web/dev_docs/openrev.md` |
| ShipStreak | `ShipStreak/dev_docs/openrev.md` |
| TimeLeak | `TimeLeak/dev_docs/openrev.md` |

## ShipSafe.st boilerplate (not wave 1 prod)

Clone apps: copy from `PORT_PLAYBOOK.md` (Next file set + dual-fire at existing DF sites). No production wire until a product ships.

## Backlog (not this wave)

- Threads / BIP social fork
- Crawler → alert
- Priora / ThinkMate wave 2
- Globe polish
- Historical DataFast import (IDs don’t transfer)
