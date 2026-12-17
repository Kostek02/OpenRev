# OpenRev platform (wave-1)

Worker: `https://openrev.kljr-dev.workers.dev`  
Ops: `node scripts/openrev-ops.mjs …`  
Budget SoT: decision OS = joins (cookie ↔ Stripe ↔ GSC ↔ tagged links), not more trackers.

## Live config

| Knob | Value |
|------|--------|
| `PUBLIC_URL` | `https://openrev.kljr-dev.workers.dev` (custom `analytics.kljr.dev` deferred) |
| `RETENTION_DAYS` | `180` (raw events/sessions pruned; payments kept) |
| Alerts | Off (Discord removed 2026-12-16) — use dashboard / weekly smoke |
| Stripe OpenRev webhooks | SiteFolio / ShipSafe / ShipStreak `whsec` encrypted in D1 (2026-12-16) |

## Sites

| Slug | Domain | KPI | Stripe OR webhook |
|------|--------|-----|-------------------|
| makerhunt | makerhunt.space | signup | optional (DF/OR payment goals) |
| sitefolio | sitefolio.app | payment | wired |
| shipsafe-web | shipsafe.st | payment | wired |
| shipstreak | shipstreak.space | signup | wired |
| timeleak | timeleak.space | see_the_year | n/a |

## Weekly decision ritual (≤30 min)

```bash
cd /Users/kl/Desktop/Coding/OpenRev
for s in makerhunt sitefolio shipsafe-web shipstreak timeleak; do
  echo "=== $s ==="
  node scripts/openrev-ops.mjs smoke-api --site "$s"
done
```

Then pick **one** of each:

1. Channel to push (needs tagged links — [CAMPAIGN_TAGS.md](./CAMPAIGN_TAGS.md))
2. Funnel step to fix
3. SEO landing/keyword (after GSC — [GSC_CONNECT.md](./GSC_CONNECT.md))

Add a **Note** on the chart if you shipped/outreach’d. No chat alerts — weekly smoke is the habit.

LifeOS: see `Life/00_SYSTEM/weekly-review.md` → OpenRev portfolio smoke line.

## Alerts

Skipped. `createAlerts` / `alerts-wave1` no-op without `OPENREV_ALERT_DISCORD_WEBHOOK` (intentionally unset).

## Stripe secrets

Already created per-account endpoints → OpenRev integration IDs in `.env.sites`.  
Verify: one real payment → Revenue panel attributed.

## GSC (operator ACL once)

1. Follow [GSC_CONNECT.md](./GSC_CONNECT.md) — enable API + add Firebase SA as Restricted user per property.
2. `node scripts/openrev-ops.mjs gsc-sa --site <slug> --env <product.env>`

Agent cannot enable GCP APIs with Firebase Admin privileges (403).

## Identify

| App | Login identify | Checkout metadata |
|-----|----------------|-------------------|
| MakerHunt / SiteFolio / ShipStreak | cookie → persist + identify | yes |
| ShipSafe Web | cookie → persist + identify (fixed 2026-12-16) | yes |
| TimeLeak | n/a (no auth) | n/a |

## Usage / headroom

- Account → Usage in dashboard, or monthly: pageviews via overview smoke.
- CF free: ~100k Worker req/day; D1 500 MB — `RETENTION_DAYS=180` protects storage.
- Do not spam goals or manual `openrev("pageview")`.

## DF sunset gates (per site, after ~7d dual-run)

Do **not** remove DataFast until that site passes ([DF_SUNSET.md](./DF_SUNSET.md)):

1. Fresh visit → country/city non-empty
2. Goals visible in OpenRev
3. Crawlers ≥1 hit
4. Checkout products: Stripe `openrev_visitor_id` + payment attributed
5. Revenue/goal counts ≈ DataFast for the dual-run window

Dual-run start (wave-1 wire): **2026-12-16** → earliest sunset review **2026-12-23**.

## Campaign tags

[CAMPAIGN_TAGS.md](./CAMPAIGN_TAGS.md) — every Threads/BIP/HN/email/share link.

## ShipSafe.st boilerplate

Not wave-1 prod. Clone from [PORT_PLAYBOOK.md](./PORT_PLAYBOOK.md).

## Backlog

- Threads / BIP social fork (OpenRev)
- Crawler → alert
- Priora / ThinkMate wave 2
- Custom analytics domain
- Historical DataFast import (IDs don’t transfer)
