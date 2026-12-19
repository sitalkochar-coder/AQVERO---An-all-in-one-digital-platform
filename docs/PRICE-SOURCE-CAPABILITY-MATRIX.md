# AQVERO retailer price-source capability matrix

Last reviewed: 2026-12-19

## Evidence and safety rules

- A campaign list, affiliate deeplink, search result or retailer landing page is not a verified product catalogue or price feed.
- AQVERO may label a price verified only when an authorized source returns the exact product/variant, a positive amount and an explicit matching currency.
- Stock, seller, delivery, shipping and return claims require their own trusted source fields. Missing fields remain unknown; they are never inferred.
- "Integration exists" means repository code is present. It does not prove credentials, publisher approval, API entitlement, live provider response or production behaviour.
- Automated history collection and long-term retention remain disabled until the source's current terms and data-retention rules are confirmed.

## Current capability matrix

| Source | Repository integration evidence | Product catalogue / exact product price | Affiliate capability | Current AQVERO treatment |
|---|---|---|---|---|
| Amazon Creators API | Server-side SearchItems proxy at `functions/api/amazon/search.js`; supports configured marketplace mapping and validates provider amount/currency. | SearchItems can return product data and an offer price when the provider supplies it. Exact-ASIN refresh is implemented in the Price Tracker. | Partner-tagged product URL generation is implemented. | Conditional integration. Credentials, marketplace eligibility, live response coverage and current terms must be verified per market. No scheduled checks until terms and retention are confirmed. |
| AJIO / Trackier | Campaign retrieval and deeplink conversion exist in `functions/api/ajio/campaigns.js` and `functions/api/ajio/deeplink.js`. | No authorized product catalogue or verified live product-price feed is evidenced by the current integration. | Campaign and product-URL deeplink routing are available, subject to campaign approval. | Do not treat campaign metadata as product prices. Wait for an authorized catalogue/feed before showing verified AJIO prices. |
| Cuelinks V3 | Campaign discovery, CPC finder and reporting integrations exist. Historical audit results exposed campaign/offer metadata, not a reliable product price catalogue. | No verified exact-product price feed is currently evidenced. | Link conversion is available for eligible merchants; each merchant's current approval and redirect must be checked. | Use for eligible affiliate/CPC campaign discovery and link routing only. Never convert campaign payout/EPC into a product price. |
| Flipkart | No verified authorized product catalogue integration is currently evidenced in this project. | Not confirmed. | Older link-conversion tests were not affiliated; current eligibility must be rechecked before use. | Do not claim live Flipkart prices or supported affiliate links. |
| Myntra | No verified authorized product catalogue integration is currently evidenced in this project. | Not confirmed. | Not confirmed. | Research authorized catalogue and affiliate access before integration. |
| Tata CLiQ | No verified product catalogue integration is currently evidenced. Earlier Cuelinks link conversion returned affiliated=true. | Not confirmed. | Earlier Cuelinks deeplink conversion was affiliated; current campaign eligibility and redirect must be revalidated. | Affiliate routing only after current approval checks; no verified price claim. |
| Other retailers | No source-specific evidence recorded here. | Not confirmed. | Not confirmed. | Add only after documented authorization, product identity, price, currency and delivery coverage tests. |

## Required onboarding evidence

Before a retailer can contribute a verified price, record:

1. Official API/feed documentation and the publisher's actual entitlement.
2. Current approval status for AQVERO's publisher/channel and target market.
3. Exact product identifier and variant attributes returned by the source.
4. Price amount, explicit ISO currency and the provider's source/check timestamp.
5. Seller identity and stock fields, if available.
6. Shipping cost and delivery-country eligibility, if available.
7. Rate limits, refresh cadence, attribution requirements and caching/retention restrictions.
8. Failure behaviour, source health monitoring and a repeatable contract test.
9. Affiliate link conversion and final redirect destination, tested independently from price retrieval.

## Blockers and next decisions

- **Task 101 — Amazon terms:** unresolved. Obtain and review the current official Creators API / Associates terms for refresh frequency, caching, price display, historical retention, attribution and automated monitoring. Do not infer permission from the existence of API credentials.
- **Task 102 — capability matrix:** documented in this file. This is an evidence inventory, not proof of live source availability.
- **Task 103 — normalized observation:** use product identity + variant, retailer, seller, market, amount, currency, source, checked timestamp, provider timestamp (nullable), verification state and source reference. Preserve observations as append-only records; never rewrite old prices.
- **Task 106 — scheduling architecture candidate:** a separate Cloudflare Worker with Cron Triggers, backed by a private Supabase Postgres job queue, is the proposed architecture. Keep it separate from the static Pages deployment. The Worker must use server-side secrets, bounded batches, per-provider rate limits and idempotent writes. This is a design decision only; no scheduler is enabled.
- **External setup:** the existing Supabase watchlist schema has not been applied. Queue schema, worker secrets and test accounts are not provisioned. Do not mark cloud sync or scheduled checks active until these prerequisites are independently verified.

## Acceptance gate

No automated Amazon price polling may be enabled until task 101's terms review is documented and a test confirms that the proposed cadence, retention, attribution and notification use are allowed. No other retailer may be added as a verified-price source without equivalent source-specific evidence.
