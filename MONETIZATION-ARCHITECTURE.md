# AQVERO Monetization Architecture

## Hostname profiles

The shared codebase serves three hostnames:
- `aqvero.in`
- `www.aqvero.in`
- `x.aqvero.in`

All hostnames use the same product, tools, games, accounts, content, campaign eligibility rules, country targeting, personalization controls and analytics. The only intentional difference is promotion density:
- Standard hostnames: lower density.
- X hostname: higher density.
- Mobile layouts: lighter than desktop/Mac.
- Density targets are layout targets, not per-user frequency caps.

## Monetization order

1. Approved affiliate campaigns and relevant offers.
2. Google AdSense when approved and serving.
3. Adsterra only as a last-resort backup.
4. Monetag is excluded.

Do not fill a slot with an unapproved advertiser. If no eligible offer exists, leave the slot empty.

## Campaign eligibility

A campaign must have an explicit approved affiliation status. The normalized Cuelinks status allow-list currently recognizes only `approved`; `not_applied`, `open`, `pending`, `applied`, `under_review`, `requested`, unknown, missing or malformed values are not eligible.

Country eligibility must be explicit:
- Match the visitor's detected or manually selected country first.
- A neighbouring-country offer is eligible only when the campaign confirms service/delivery there.
- International fallback requires explicit country eligibility.
- Empty or missing country lists are not proof of worldwide availability.

Do not infer a product catalogue from merchant campaigns. Cuelinks audit data includes campaign and coupon/deal metadata, but the completed offers audit did not establish SKU, product image, product price or product URL fields. Use merchant/deal cards until a verified product feed is available.

## Ranking and replacement

Rank only eligible campaigns. Consider:
- Merchant/brand trust.
- Purchase likelihood and relevance.
- EPC and expected earnings per 1,000 impressions when the source provides enough data.
- Explicit CPC payout type and payout amount.
- Country eligibility, campaign status, permissions and working tracking route.

If an offer expires or becomes ineligible:
1. Replace it with an eligible offer from the same or related category.
2. If none exists, use the best eligible offer from another category, including CPC.
3. If no eligible campaign exists, leave the slot empty.

A click is not a conversion. Estimated earnings and confirmed commissions must be reported separately.

## Refresh and cache

Target refresh: every 12 hours. If the provider is unavailable or rate-limits requests, retry on a 24-hour fallback schedule. Do not mark stale data as current. Immediately suppress campaigns known to be expired, withdrawn or no longer approved.

## Personalization and privacy

- Anonymous visitors: device-local preferences.
- Signed-in visitors: account-synced preferences.
- Behaviour signals may be used where permitted.
- Visitors can disable personalization and clear stored personalization data.
- These controls do not disable advertisements; non-personalized/contextual ads may still appear.
- No per-user promotion frequency cap is imposed, but layouts must remain compact and avoid repetitive bulk.

## Disclosure and UX

- Put a small, readable Sponsored/Affiliate label immediately below each paid placement.
- Put the full disclosure at the end of content: “AQVERO may earn a commission from qualifying purchases.”
- Integrate promotions into relevant content and use dedicated promotional sections where appropriate.
- Prioritize high-intent pages. Keep games, Cricket Auction and study workflows light and uninterrupted.
- Never cover controls, consent UI, tool outputs or active gameplay.

## Analytics

Track impressions, clicks, CTR, conversions, confirmed commissions, CPC revenue, country, device and campaign where permitted. Optimize only from valid observed data and never treat clicks as sales.

## Verified data gaps before public campaign delivery

- The Cuelinks campaign API has 25,781 campaigns across 860 pages. The earlier audit inspected only 5 pages; the exact approved campaign population is not yet verified.
- The Cuelinks offers audit covered 1,006 offers across 34 pages. It found campaign names/categories, offer status and dates, with coupon codes on some records, but did not establish a product catalogue.
- The existing affiliation report recognizes `approved` as the approval status, but no approved campaign record was confirmed in the sampled first-page data. A complete campaign status scan is required before enabling live campaign delivery.
- Existing Cuelinks diagnostic endpoints need inbound admin protection before they are used as an administrative sync surface.
- A reliable scheduled 12-hour refresh mechanism and storage for the approved campaign catalogue must be selected and configured before claiming automatic refresh is operational.
