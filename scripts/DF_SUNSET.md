# DataFast sunset (after dual-run gate)

**Do not turn off DataFast before the gate.** Dual-run start: **2026-12-16**. First review: **2026-12-23**.

## Per-site checklist

| Gate | MakerHunt | SiteFolio | ShipSafe | ShipStreak | TimeLeak |
|------|-----------|-----------|----------|------------|----------|
| Geo (country on fresh visit) | | | | | |
| Goals visible in OpenRev | | | | | |
| ≥1 crawler hit | | | | | |
| Stripe payment attributed (if checkout) | n/a or ✓ | | | | n/a |
| ~7d OR ≈ DF counts | | | | | |
| Pass date | | | | | |

## When a site passes

1. Remove DataFast script from layout / root.
2. Remove DF dual-fire from analytics helpers (keep OpenRev only) — or leave no-ops if `DATAFAST_API_KEY` unset.
3. Unset `DATAFAST_*` on Vercel for that project.
4. Cancel / pause DataFast billing for that website if no other products share the plan.
5. Keep OpenRev cookie script + proxy + Stripe metadata.

## Cash win

DataFast is the only recurring analytics cash after OpenRev is on CF free. Sunset reclaim is the budget lever; it is **not** a data upgrade.
