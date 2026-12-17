# Campaign tags (OpenRev attribution)

Without tags, Threads / BIP / email / share traffic collapses to **Direct** and channel bets die.

## Required query params

Every outbound growth link:

```
utm_source=<channel>&utm_medium=<type>&utm_campaign=<id>&ref=<short>
```

| Surface | utm_source | utm_medium | utm_campaign | ref |
|---------|------------|------------|--------------|-----|
| Cold email | `cold` | `email` | e.g. `ss_offer`, `mh_c1`, `sf_offer` | `kljr` |
| Threads / BIP post | `threads` or `bip` | `social` | e.g. `mh_launch`, `ss_bip` | `threads` / `bip` |
| HN post | `hn` | `social` | e.g. `mh_show` | `hn` |
| Product share UI | `share` | `social` | `listing_share` / `timeleak_share` | `share` |
| Newsletter | `newsletter` | `email` | issue id | `nl` |

OpenRev maps these to **source + channel** automatically ([channels](../docs/tracking/channels.md)). `ref` alone is enough when UTMs are awkward; prefer both.

## Already wired

- Cold email packs: `Threads_Automation/.../campaigns/GREENLIGHT.md` (`utm_*` + `ref=kljr`)
- MakerHunt listing share: `withShareCampaign()` in `MakerHunt/src/lib/hunt/share-copy.ts`
- TimeLeak share URL: `sharePageUrl()` tags `timeleak_share`

## Operator habit

Before posting / sending: open the link once, confirm OpenRev Realtime shows the campaign (not Direct).
