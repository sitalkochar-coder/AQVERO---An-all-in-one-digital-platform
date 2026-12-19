# AQVERO rolling 100-task delivery tracker

Last updated: 2026-12-19

## Rolling checklist rules

- Keep exactly 100 active, not-yet-completed tasks on the checklist.
- When a task is genuinely complete, move it to the permanent Completed register, increment the cumulative completed count by one, and add the next uncompleted task from the backlog so the active checklist returns to 100.
- Never delete completed history or reuse a completed task number.
- Count a task as complete only after implementation, relevant validation, successful Cloudflare production deployment, and production behaviour verification. If a task requires an external setup (for example Supabase SQL, API approval, credentials, or user configuration), mark it "Awaiting external setup" rather than complete.
- Distinguish "Implemented", "Validated", "Deployed", and "Production verified". A successful GitHub commit alone is not completion.
- Break large tasks into independently verifiable tasks only when necessary; don't inflate the completed count with partial work.
- Record each change here in the same commit as, or immediately after, the implementation.

## Progress counters

| Metric | Count |
|---|---:|
| Active checklist size | 100 |
| Cumulative completed tasks | 0 |
| Active tasks fully production-verified | 0 |
| Active tasks awaiting external setup | 1 |

**Baseline note:** The previous chat checklist was an interactive session checklist, not a durable project record. Its checked state was not persisted. The cumulative counter therefore starts at zero for this auditable ledger; earlier implementation is not retroactively counted until each matching checklist item is verified against production.

## Current 100 active tasks

### Price Intelligence — tasks 1–25

1. Audit and document current product-name and product-URL search behaviour. — Audited and documented; production behaviour verification pending
2. Improve product identity extraction from retailer URLs and product names. — Implemented, validated and deployed to Pages preview; production behaviour verification pending
3. Separate exact product matches from similar alternatives in results. — Implemented, validated and deployed to Pages preview; production behaviour verification pending
4. Display the retailer, seller and source for every returned price. — Implemented, validated and deployed to Pages preview; production behaviour verification pending
5. Display the source timestamp and freshness state for every price. — Implemented, validated and deployed to Pages preview; provider price-update timestamp unavailable, production behaviour verification pending
6. Integrate Amazon product lookup where API access and terms permit. — Server-side Creators API integration implemented; credentials, marketplace approval and production behaviour verification pending
7. Verify Amazon marketplace/country handling and currency display. — Eight UI markets mapped to API currencies; strict provider-currency matching implemented, validated and deployed to Pages preview; production verification pending
8. Integrate AJIO product data only through an authorised, verified source. — Awaiting confirmation of an authorised product catalogue feed; current Trackier routes expose campaigns and deeplinks, not a product catalogue
9. Research and verify authorised Flipkart product-data access.
10. Research and verify authorised Myntra product-data access.
11. Research and verify authorised Tata CLiQ product-data access.
12. Add further retailer integrations only after source and terms verification.
13. Normalize product titles, variants, sizes and colours for comparisons.
14. Detect and display variant mismatches instead of silently comparing them.
15. Show seller identity and seller trust evidence when available.
16. Show stock/availability only when confirmed by a live trusted source.
17. Show shipping cost and delivery eligibility only when confirmed.
18. Show return-policy details with source attribution when available.
19. Clearly label live verified prices, cached prices and manual observations.
20. Never present search-engine snippets or affiliate campaign offers as verified prices.
21. Add a robust empty-results and unsupported-retailer experience.
22. Add retry, timeout and provider-error handling for product lookups.
23. Add safe URL validation and retailer-domain allowlisting.
24. Add price comparison sorting and useful result filters.
25. Test product lookup on Android and desktop across supported retailers.

### Price History and Alerts — tasks 26–40

26. Preserve price observations with source, currency and timestamp.
27. Show price movement between the latest observations.
28. Show recorded minimum and maximum prices.
29. Show observation count and history coverage clearly.
30. Improve price-history chart and table readability.
31. Add watchlist search.
32. Add watchlist filters for target, history and retailer-linked products.
33. Add watchlist sorting by date, name, price and observation count.
34. Create and test the private Supabase watchlist schema.
35. Configure AQVERO Supabase authentication for Price Intelligence.
36. Verify row-level security with two separate test accounts.
37. Merge local and cloud watchlists without losing observations.
38. Verify cross-device sync on two devices.
39. Implement scheduled price checks with a persistent queue and approved sources.
40. Implement opt-in alerts, deduplication and delivery when the page is closed.

### Smart Shopping — tasks 41–55

41. Keep Price Intelligence and Smart Shopping as two clearly separate experiences.
42. Build the Smart Shopping landing page and category navigation.
43. Build fashion listings with verified product/source data.
44. Build electronics listings with verified product/source data.
45. Build beauty listings with verified product/source data.
46. Build home and lifestyle listings with verified product/source data.
47. Build sports listings with verified product/source data.
48. Add multi-retailer product discovery.
49. Add exact-match and similar-product comparison views.
50. Add filters for price, brand, category and availability where verified.
51. Show seller, delivery, returns and offer qualifications clearly.
52. Implement automatic country detection with manual override.
53. Prioritise retailers that deliver to the visitor's country.
54. Keep international alternatives hidden until delivery eligibility is confirmed.
55. Finish and test the purple/pink mobile-first shopping interface.

### Cuelinks and affiliate reliability — tasks 56–65

56. Maintain a documented Cuelinks V3 authentication and scope check.
57. Refresh and audit campaign eligibility using the provider's approved status.
58. Separate campaign promotions from product catalogue listings.
59. Test affiliate-link conversion for each supported merchant.
60. Verify redirect destination and preserve user-facing retailer identity.
61. Record clicks, transactions and commission by campaign.
62. Reconcile transactions and reporting windows.
63. Investigate missing transactions using provider-supported endpoints.
64. Show EPC and conversion metrics only when supported by report data.
65. Add clear affiliate disclosures at relevant placements.

### Monetisation — tasks 66–75

66. Review AdSense status and policy compliance. — In progress: December 19 low-value-content remediation; live production review pending
67. Optimise approved Adsterra placements without obstructing the interface.
68. Keep Monetag removed from aqvero.in.
69. Keep AQVERO X monetisation changes isolated from the main experience unless explicitly approved.
70. Audit ad density and placement on mobile.
71. Add clearly labelled sponsored placements where eligible.
72. Improve contextual affiliate recommendations without forced redirects.
73. Improve Amazon product recommendation placements.
74. Track revenue, clicks and conversion by placement.
75. Measure revenue per visitor and protect user experience.

### SEO and growth — tasks 76–85

76. Audit technical SEO and crawlability.
77. Verify Google indexing and sitemap coverage.
78. Verify Bing indexing and sitemap coverage.
79. Maintain AI discovery files and structured application metadata.
80. Improve page titles and meta descriptions.
81. Improve internal linking between tools, games and shopping pages.
82. Create useful search landing pages without thin or duplicate pages.
83. Improve India search visibility.
84. Improve US search visibility.
85. Measure organic traffic and landing-page conversion.

### Product quality, games and infrastructure — tasks 86–100

86. Improve homepage clarity and route visitors to useful features.
87. Improve navigation and site-wide search.
88. Audit mobile responsiveness and accessibility.
89. Audit calculators and repair broken or placeholder tools.
90. Review Movie Finder and Instagram downloader; fix or remove non-working experiences.
91. Build and test the astrology/entertainment area.
92. Audit Cricket Auction public and private rooms.
93. Test mobile bidding and host-controlled chat.
94. Verify master player directory and independent format catalogues.
95. Verify IPL 2026 player coverage and player classifications.
96. Audit Cricket Auction results, statistics and engagement.
97. Verify Cloudflare Pages production deployment and custom domains.
98. Audit API security, rate limits, secrets and production logs.
99. Measure Core Web Vitals and test Android plus desktop.
100. Establish a recurring analytics, retention and global growth review.

## Current implementation notes (not counted as completed tasks yet)

- Recent Price Tracker commits: `38843c8e` (latest-observation movement), `1c73cb70` (watchlist search), `89d7c91e` (watchlist filters and sorting), `68ce617f` (recorded high/low).
- Cloud-sync client implementation: `55ca8408`.
- Private Supabase watchlist migration: `6312af93`, file `database/aqvero-price-watchlist.sql`.
- Documentation update: `5110bbcf`.
- Validation for `68ce617f`: GitHub Actions run `50334050525` passed.
- Cloudflare deployment for `68ce617f`: run `50334050547`; at the time of this ledger update it was still running. Do not mark related tasks deployed until it succeeds and production behaviour is checked.
- Supabase SQL has not yet been applied in the project. Cross-device sync must remain marked awaiting external setup until schema, authentication and two-account RLS tests pass.
- Scheduled checks and closed-page notifications are not implemented yet.


- Price Intelligence search audit: `docs/PRICE-INTELLIGENCE-SEARCH-AUDIT.md` (2026-12-18).
- Amazon product URL identity improvement: commit `4c10da49`; recognizes exact ASINs from supported Amazon marketplace hosts and common product URL paths/query parameters, then searches the matching marketplace.
- Validation run `50334654455`: success (JavaScript, inline scripts, JSON/XML/SQL delimiters, local links and Python sync checks all passed).
- Cloudflare Pages deployment run `50334655008`: success; preview deployment `https://bfae0910.aqvero---an-all-in-one-digital-platform.pages.dev`. This confirms Pages deployment, not independent browser verification on `aqvero.in` or the preview.
- Tasks 1–2 remain active until the live search behaviour is checked in a browser; no completed count has been incremented.


- Exact-title/ASIN result grouping: commit `46c11b0a`; exact title/ASIN results are separated from other Amazon search candidates. Non-exact results are explicitly labelled as unconfirmed alternatives; title matches still require variant checks. Validation `50336002359` passed; Pages deployment `50336002342` succeeded at `https://c3ab6dfb.aqvero---an-all-in-one-digital-platform.pages.dev`.
- Price source attribution: commit `5e21f844`; each catalogue card explicitly identifies Amazon marketplace as retailer/price source and states when seller data was not supplied. Validation `50336185078` passed; Pages deployment `50336185276` succeeded.
- Price freshness disclosure: commit `c3e47e40`; each card displays the source-response fetch time from `payload.checkedAt` and states that Amazon did not supply a separate underlying price-update timestamp. This deliberately avoids claiming the retailer last changed the price at fetch time. Validation `50336358894` and deployment `50336358542` passed; preview `https://2d1057e1.aqvero---an-all-in-one-digital-platform.pages.dev`.
- Tasks 1–5 remain active and not counted complete until live behaviour is independently verified. Preview deployment is not custom-domain production verification.


- Amazon market/currency audit: the eight selectable markets map to configured API currencies (IN/INR, US/USD, GB/GBP, CA/CAD, AU/AUD, DE/EUR, SG/SGD, AE/AED). The API now displays a price only when the provider explicitly supplies the expected currency; missing or mismatched currency is rejected rather than guessed. Commit `e82df346`; validation `50336529596` passed; Pages deployment `50336529620` succeeded at `https://0a339d6a.aqvero---an-all-in-one-digital-platform.pages.dev`.
- Amazon Creators API server proxy already exists in `functions/api/amazon/search.js`, but live credentials, Associates eligibility, marketplace tags and actual provider responses remain external/production verification dependencies.
- AJIO source audit: `functions/api/ajio/campaigns.js` retrieves Trackier publisher campaigns and `functions/api/ajio/deeplink.js` converts AJIO product URLs into affiliate deeplinks. These are not a product catalogue or price feed. Do not use campaign metadata as product price evidence; wait for an authorised AJIO catalogue/feed source.

## Permanent completed-task register

No tasks have yet been entered into this auditable register. Add a dated entry here for every task only after all completion criteria above are met. Keep the cumulative counter in sync.


## AdSense readiness audit — 19 December 2026

- Google AdSense reported a Low-value content policy issue. A new review must wait until the live site has been checked; no approval outcome is guaranteed.
- Sitemap audit: all 52 sitemap URLs resolve to a corresponding repository file or directory index. This verifies repository path coverage only, not live HTTP status, indexability, page quality or user engagement.
- Corrected the What's New page canonical URL to `https://aqvero.in/whats-new.html`; the prior canonical pointed to a different, nonexistent path.
- Expanded About page with specific product areas, intended use, quality principles, feature limitations, privacy and affiliate transparency, and support email.
- Rewrote What's New with dated, concrete product changes and limitations for Price Intelligence and Price Tracker.
- Expanded FAQ with accurate answers about local file processing, browser storage, optional sync setup, retailer search vs verified prices, background alerts, advertising and support.
- Confirmed Contact page lists `support.aqvero@gmail.com` with a mailto link and retains the GitHub issue tracker.
- Commits: `92efc76c` (About), `5b7b8c93` (What's New), `8884dba3` (FAQ), `90f650ff` (What's New date metadata correction).
- Final site validation run `50440636405`: success.
- Final Cloudflare Pages deployment run `50440636437`: success; preview `https://0a526b6b.aqvero---an-all-in-one-digital-platform.pages.dev`.
- The preview was deployed, but this environment could not independently fetch the preview or custom domain. Do not mark the AdSense remediation complete or request review until the live custom domain is checked on mobile and desktop.
- Remaining high-priority review work: inspect indexed tool pages for thin or non-functional experiences; check every canonical/robots directive and live HTTP response; test key workflows on a phone; verify privacy/consent and ad behaviour; confirm Search Console indexing and genuine user activity. Do not add filler pages or fabricate engagement.


## AdSense readiness sprint log — 2026-12-19

- `4c046e11` — expanded the Age Calculator with practical calculation guidance, examples, leap-year handling and limitations. Validation succeeded; its first Pages deployment was cancelled by the next commit, and the change was included in the later successful deployment.
- `94574865` — expanded the Word Counter with metric definitions, counting behaviour, an example and limitations. Validation run `50440843848` succeeded; Pages deployment run `50440843865` succeeded. Preview: https://8e13f71e.aqvero---an-all-in-one-digital-platform.pages.dev
- `29c1523f` — expanded BeforeYouShare with a privacy checklist, safer redaction workflow, manual-only detection limits and file-handling explanations. Validation run `50441014037` succeeded; Pages deployment run `50441014070` succeeded. Preview: https://d4e0fddb.aqvero---an-all-in-one-digital-platform.pages.dev
- `a74833af` — added the Price Intelligence page and Price History & Alerts page to `sitemap.xml`. Validation run `50441080567` succeeded; Pages deployment run `50441080544` succeeded. Preview: https://7925d708.aqvero---an-all-in-one-digital-platform.pages.dev
- Repository audit: 72 tool/game/deal directory index pages exist. Retired Instagram Downloader and Movie Finder pages are explicitly marked `noindex` and are absent from the sitemap. Several legacy calculator URLs are redirect stubs into Finance Master and are also absent from the sitemap. Price Intelligence and Price History & Alerts were public canonical pages missing from the sitemap; both are now included.
- Verification limitation: the deployment workflows and previews are confirmed, but this environment cannot resolve external website DNS, so the custom domain `https://aqvero.in` and live page behaviour could not be independently verified. Do not mark these tasks production-complete or increment the cumulative completed counter until the custom domain is checked.
- Current cumulative completed count remains **0** under the tracker's strict production-verification rule.


## AdSense readiness sprint log — 2026-12-19 (continued)

- `cc2939ab` — improved Password Generator guidance and corrected the ambiguous-character exclusion control so it actually changes the generated character pool; aligned accepted password length with the 8–64 UI range. Validation run `50442124983` succeeded; its initial Pages deployment run `50442124901` was cancelled by the next commit. The change was included in the later successful cumulative deployment.
- `282331f5` — aligned Translator's enforced input limit with its 500-character UI limit and added clear external-provider, privacy and machine-translation limitations. Validation run `50442136261` succeeded; its initial Pages deployment run `50442136242` was cancelled by the following commit. The change was included in the later successful cumulative deployment.
- `358d7742` — added QR Generator usage, scanning/printing checks, static-vs-dynamic QR explanation, and honest analytics/CDN/privacy limitations. Validation run `50442148260` and Pages deployment run `50442148308` succeeded; this cumulative deployment includes the preceding Password Generator and Translator changes.
- `553eb33f`, `617dd7e0` and `346f265d` — added direct `mailto:support.aqvero@gmail.com` contact links to Privacy Policy, Affiliate Disclosure and Terms. Validation run `50442240993` passed; final cumulative Pages deployment run `50442240961` succeeded. The intermediate two deployment runs were cancelled by subsequent commits; the final deployment includes all three changes.
- `beb14b96` — added Finance Calculator Master methodology, interpretation guidance and FAQs for tax arithmetic, EMI, SIP/SWP, deposits, inflation/retirement and CAGR; clarified currency selector and model limitations. Validation run `50442502629` succeeded; Pages deployment run `50442502574` succeeded.
- Updated sitemap audit: 54 unique sitemap URLs map to repository files; no duplicate sitemap URLs or missing repository paths were found. This remains a repository-only audit, not live HTTP or indexing verification.
- Focused page audit: Price Tracker correctly discloses device-local storage, manual refresh/record-triggered alerts, no background retailer checks and no closed-page notifications. Student Toolkit correctly discloses local-only planner storage and that shared course submissions require database setup. These limitations must remain visible until the corresponding backend features are genuinely active.
- The Finance Master now has additional educational content; no claims of guaranteed returns or personalised financial/tax advice were added.
- All changes above are present on `main` and the final relevant Cloudflare deployment workflows succeeded. Custom-domain production behaviour and mobile/desktop rendering remain independently unverified in this environment.
- Cumulative production-verified completed count remains **0**. Do not move tasks into the permanent completed register until `aqvero.in` is checked and the relevant user-facing behaviour is tested.


## AdSense quality and calculator-correctness sprint — 2026-12-19 (continued)

- `d0ba8521` — fixed Percentage, Discount and Tip calculators so blank/non-finite values and invalid ranges are rejected instead of displaying NaN. Validation run `50442824547` succeeded; Pages deployment run `50442824432` succeeded.
- `d7bf253e` — added finite-number validation to GST, EMI, SIP, SWP, RD, lump sum, PPF, NPS, retirement, goal, CAGR and inflation calculations. Validation run `50442910980` succeeded; Pages deployment run `50442910941` succeeded.
- `c7c2d7b1` — required whole-year PPF projection duration and clarified that the RD estimate models deposits at the beginning of each month. Validation run `50442983279` succeeded; Pages deployment run `50442983185` succeeded.
- `8affeebe` — removed unsupported 85–90% accuracy language from Income Tax Calculator, changed the custom-country rate default to blank, added explicit validation/error handling, and made custom-rate changes recalculate. Validation run `50443117345` succeeded; Pages deployment run `50443117271` succeeded.
- `de5b8628` — corrected India standard deduction to apply to salary income only and corrected the 2025 US single-filer second bracket threshold to $48,475. Validation run `50443183038` succeeded; Pages deployment run `50443183051` succeeded.
- `e3b2b724` — corrected Text Case Converter canonical metadata, added instructions/limitations, improved Unicode-aware title/sentence case and made alternating case skip punctuation/spacing. Scientific Calculator now has seven explicit key rows for 35 keys, labels `%` as `mod` to match Math.js remainder behaviour, and offers an expandable usage guide. Validation run `50443346470` succeeded; Pages deployment run `50443346482` succeeded.
- New audit finding: Unit Converter accepted negative length/weight/area values and could show an infinite result for extreme inputs; the trapezoid area calculator also accepted a zero-length side. The next implementation rejects these cases and adds clear formulas, regional land-unit guidance and privacy/accuracy explanations.
- The latest calculator changes are deployed to the Pages preview through successful workflows, but custom-domain production behaviour and real device rendering still require direct verification. Cumulative production-verified completed count remains **0**.


## Input integrity sprint — 2026-12-19

- New audit finding: Crypto Mining Profitability accepted a miner hash rate larger than the whole network and did not guard against arithmetic overflow. The live currency converter treated an empty amount as zero. The next patch adds explicit required-field checks, a physical hash-rate bound, finite-result protection and clear empty-amount feedback.
- `42c1062c` — Crypto Mining Profitability now requires every input, rejects a miner hash rate above the network hash rate, and guards all derived values against overflow. The live currency converter now rejects a blank/negative amount and checks for overflow instead of formatting an infinite result as zero. Validation run `50443586956` succeeded; Pages deployment run `50443586949` succeeded. This is still preview/deployment workflow evidence, not a custom-domain production check.

- Next batch: SEO Toolkit source audit expanded with practical title/description, heading hierarchy, image-alt and accessible-link checks, plus an explanatory on-page SEO guide. Global Money Toolkit live conversion now guards multiplication overflow. These edits are queued for validation/deployment.


## Campaign intelligence and site-quality sprint — 2026-12-19

- `d41f6d73` — Unit Converter now rejects negative/non-finite length, weight and area inputs, enforces absolute-zero temperature, rejects zero dimensions, and explains shape formulas, regional West Bengal land-unit assumptions and limitations. Validation run `50443434668` succeeded; Pages deployment run `50443434650` succeeded.
- `698cd689` — SEO Toolkit now audits title/description length, H1/H2, image alt text, canonical URL, viewport, accessible link names and heading hierarchy, and explains the limits of source-level SEO checks. Global Money Toolkit rejects conversion overflow. Validation run `50443723863` succeeded; Pages deployment run `50443723878` succeeded.
- `aa9050a8` — added a CPC-only campaign endpoint and a private Control Room finder that ranks only explicit positive `payout_type: CPC` offers by payout, with EPC used only as a tie-breaker. Expanded the scan to up to 10 pages of 500 campaigns so it does not silently mistake the first 500 EPC-sorted rows for the full catalogue. Validation run `50443977035` succeeded; Pages deployment run `50443977037` succeeded. Live campaign values and AQVERO-specific approvals still need to be checked in the Control Room.

- CPC finder follow-up is implemented in `096b07dc`; it scans up to 10 pages of 500 campaigns and adds a Control Room UI for country/limit selection and payout-ranked results. Validation `50444089733` and Pages deployment `50444089659` both succeeded.

- `0cdc2bf5` — marked six legacy finance calculator URLs as `noindex,follow` redirects with a canonical to Finance Master and removed advertising/analytics from those redirect stubs. Validation run `50444225614` succeeded; Pages deployment run `50444225637` succeeded.
- `b91faf71` — Image Toolkit now has a noindex/canonical redirect to Image Master; Universal Converter now gives separate links to PDF Master and Image Master instead of redirecting every visitor to PDF; retired Instagram Downloader and Movie Finder pages no longer load analytics or ad scripts. Validation run `50444315918` and Pages deployment run `50444315876` both succeeded.

- New category-page audit: Fashion, Electronics, Beauty and Home category pages were structurally similar and had very little category-specific buying guidance. The next patch adds distinct, practical comparison checklists and FAQs for exact variants, compatibility, seller/returns and total cost without inventing live inventory or prices.

- `187e0748` — added a practical resume guide covering evidence-based summaries, truthful achievements, role tailoring, readable structure and PDF review; added a social media planning workflow covering audience, goals, platform fit, accessibility, rights and measurement. Both pages retain their local-storage and no-auto-publishing limitations. Validation run `50444502598` and Pages deployment run `50444502604` succeeded.

- `5a566b93` — added the Crypto Mining Profitability formula, consistent TH/s guidance, INR-only input caveat, fixed-assumption explanation and omitted-cost list. Validation run `50444623902` and Pages deployment run `50444623995` succeeded.

- `36eb89fb` — made CPC ranking currency-safe: the Control Room defaults to INR, accepts an optional three-letter payout currency, and groups unfiltered results by currency instead of comparing nominal values across currencies. Validation run `50444784598` and Pages deployment run `50444784549` succeeded.

- `48556fe6` — fixed stale live exchange-rate request races and rejected provider base-currency mismatches in Global Money Toolkit. Validation run `50444880933` succeeded; its Pages deployment run `50444880964` was cancelled by the following commit and the change was included in the cumulative `9612ba30` deployment.
- `9612ba30` — expanded SEO Toolkit source checks to detect multiple title/canonical tags, `noindex`, missing language and charset declarations in addition to the earlier metadata/accessibility checks. Validation run `50444883777` and Pages deployment run `50444883780` succeeded.

- `b3fe4df6` — added explicit payout-label normalisation for CPC/per-click variants; validation run `50444972202` passed, but deployment run `50444972170` failed due to a literal escaped newline in the function.
- `bc567978` — repaired the newline; validation run `50445052899` passed, but its deployment run `50445052907` was cancelled by the next source-order correction.
- `ea7dbe62` — moved the CPC payout normaliser before the campaign filter to avoid a temporal-dead-zone runtime error. Validation run `50445089120` and Pages deployment run `50445089141` both succeeded. The CPC finder now recognises explicit `CPC`, `Per Click` and `Cost Per Click` payout labels, filters by currency (INR by default), and does not compare different currencies.

- `74d2aa81` — recorded the corrected CPC finder sequence and successful `ea7dbe62` deployment in the permanent project tracker; validation run `50445192784` and Pages deployment run `50445192816` succeeded. The Control Room now explicitly explains CPC vs EPC so historical EPC is not mistaken for fixed per-click payout.

- `8d0a0cd0` — clarified CPC versus EPC in the Control Room and operations guide. Validation run `50445270961` and Pages deployment run `50445270894` succeeded.
- CPC scan completeness hardening: when Cuelinks omits pagination metadata but returns a full 500-row page, the endpoint will conservatively scan up to 10 pages and mark the result as potentially truncated rather than assuming the first 500 rows were the entire catalogue.

- CPC lookup access note: the public CPC campaign-discovery request does not require the private Cuelinks reporting token. The private token remains required for transactions, performance, invoices, channels and campaign reports.

- `9975b48f` — clarified the CPC API's explicit per-click labels, documented that campaign discovery does not need the private reporting token, and updated the Control Room explanation. Validation run `50445437358` and Pages deployment run `50445437099` succeeded.
- Next small UI improvement: show both the total CPC count across currencies and the number matching the selected payout currency, so an empty INR list is not mistaken for no CPC campaigns anywhere.


## Category buying-guide quality pass — 19 December 2026

- Expanded Fashion, Electronics, Beauty and Home & Living category pages with additional category-specific expandable FAQs. Added practical checks for discounted-item conditions and sizing, refurbished-device status and regional warranty, ingredient/expiry verification and limits of personal suitability advice, plus furniture access measurements and bulky-item return costs.
- Content is informational and does not imply live inventory, retailer verification or personalised medical advice. Validation and production deployment are pending; no checklist task or completed counter has been changed.


## Price Tracker reliability pass — 19 December 2026

- `3d6107d4` — added a 15-second request timeout to both the Price Tracker's Amazon catalogue lookup and saved-product refresh. A slow or stalled provider request now rejects into the existing visible error path instead of leaving the lookup/refresh action waiting indefinitely. This does not add background price checks; refresh remains user-initiated while the page is open. Validation and Pages deployment pending.


## Eligibility correction and latest deployment — 19 December 2026

- `7b152c83` — retired the obsolete post-2010 individual eligibility migration. The complete Supabase bootstrap explicitly preserves the full player directory and does not apply a post-2010 gate; the standalone dated migration is a no-op marked DO NOT APPLY. ODI/Test individual eligibility restrictions remain on hold. No player-selection rule was changed by this retirement commit.
- Latest code validation run `50449683466` succeeded; latest Cloudflare Pages deployment run `50449683437` succeeded for commit `7b152c839c3e6ec4b7188f859b0bbe695300ecc2`.
- Deployment workflow success is not a separate custom-domain browser verification. No Supabase SQL has been executed; all database installation and cross-device sync tasks remain pending external setup.


## Price Tracker cloud-sync hardening — 19 December 2026
- Added client-side normalization and validation of cloud watchlist records before merging: bounded fields/history, validated dates and positive prices, supported currency fallback, safe public product URLs, and rejection of invalid targets.
- Clarified local-first storage and conditional private account sync in the tracker UI.
- Commits: `b8cb80b04933b62fb7395afd9140636ec52fd8c8`, `8da50f5e72d328d78f72cb7ec292ef2b389fae57`.
- Latest code validation run `50471193063`: success. Latest Cloudflare Pages deployment run `50471193080`: success. Both completed on 19 December 2026. This confirms repository validation and Pages deployment, not independent browser verification on `https://aqvero.in`; do not count the changes as production-complete until the custom domain and user-facing behaviour are checked.


## Latest workflow confirmation — 19 December 2026

- Main HEAD at this check: `1a4bb1a4122c3bcc2c65188e75d788d0381dc6d6`.
- Code validation run `50471193063`: completed successfully. JavaScript, inline HTML scripts, JSON/XML/SQL delimiters, local links and Python sync checks all passed.
- Cloudflare Pages deployment run `50471193080`: completed successfully.
- The deployed Pages project includes the latest Price Tracker cloud-record validation and local-first/sync copy corrections.
- Custom-domain verification on `https://aqvero.in/tools/price-tracker/` has not been independently completed. The cumulative production-verified task count remains **0** under the strict rules above.


## Currency-safe watchlist sorting — 19 December 2026

- `e47d05b7` — fixed the Price Tracker's latest-price ascending/descending sort so products are grouped by currency before numeric comparison. INR values are no longer misleadingly ranked against USD, GBP, EUR or other currencies. Added an explanatory note beside the sort controls.
- This is an implementation change; validation and deployment are pending. No task counter changed.


## Price Tracker reliability follow-up — 19 December 2026

- `e47d05b7` — currency-safe latest-price sorting; validation `50475154279` and Pages deployment `50475154323` succeeded.
- `53e1c4d6` — reject whitespace-only product and seller fields; validation `50478636379` and Pages deployment `50478636415` succeeded.
- `a188da3f` — preserve valid alert deduplication state through backup restore and cloud-watchlist merge; validation `50478846564` and Pages deployment `50478846570` succeeded.
- `25da40c5` — validate and normalize local browser-storage records before loading; validation `50481248578` and Pages deployment `50481248522` succeeded.
- These are implementation and Pages workflow milestones, not independent custom-domain/browser verification. The strict production-verified task count remains unchanged. Background retailer checks, closed-browser notifications, and activated cross-device sync remain outstanding.


## Next 100-task priority backlog — tasks 101–200

These are the next delivery wave after the current active checklist. They are deliberately kept as a numbered backlog, not counted as active or completed tasks. Promote a task into the active 100 only when an active slot is freed; keep the existing rolling-checklist and production-verification rules. Order is priority-first: Price History & Alerts, trustworthy Price Intelligence, Smart Shopping, monetisation, growth, then platform/game reliability.

### Price History & Alerts foundation and automation — tasks 101–130

101. Confirm current Amazon Creators API rules for price refresh frequency, caching, historical retention, attribution and display before automated collection.
102. Create a retailer-source capability matrix covering API access, price fields, currency, marketplace, rate limits and retention terms.
103. Define a single normalized price-observation schema with product identity, seller, source, amount, currency, observation time and verification state.
104. Define immutable observation rules so refreshes append valid observations without rewriting earlier history.
105. Define stale, unavailable, rate-limited, mismatched-currency and provider-error states for every price source.
106. Select and document a supported scheduled-execution architecture compatible with AQVERO's deployed Cloudflare stack.
107. Define a persistent refresh-job schema with owner, product, retailer, marketplace, due time, attempts and status.
108. Define queue deduplication keys so the same product/marketplace is not refreshed concurrently.
109. Add safe job creation and cancellation paths with authentication and ownership checks.
110. Add bounded batch sizes and per-retailer concurrency limits.
111. Add retry with exponential backoff and jitter for transient provider failures.
112. Add a maximum-attempt policy and dead-letter handling for permanently failing jobs.
113. Add provider-specific rate-limit and cooldown handling.
114. Add job leases or another concurrency-safe claim mechanism to prevent duplicate workers.
115. Add idempotent observation writes so retrying a job cannot create duplicate history entries.
116. Add a scheduler that queues only eligible products with supported, authorized price sources.
117. Add a user-visible last-checked time and next-check estimate without promising exact execution times.
118. Add stale-price warnings and suppress stale values from lowest-price claims.
119. Add a pause/resume control for scheduled tracking per product.
120. Add a global opt-out and account-level pause for automated price checks.
121. Define notification event types for target reached, price drop, recovery and repeated unchanged price.
122. Add per-product alert thresholds and a minimum meaningful price-change threshold.
123. Add notification deduplication across devices and worker retries.
124. Add user notification preferences, quiet hours and delivery-channel consent.
125. Implement secure notification delivery that works when the browser is closed, with unsubscribe and token-revocation paths.
126. Add notification delivery logs that exclude unnecessary product/account personal data.
127. Add alert links that open the exact tracked product and market in AQVERO.
128. Add a safe fallback when notification permission is denied or delivery fails.
129. Test scheduler, queue, retry, idempotency and alert flows with mocked provider responses.
130. Run end-to-end scheduled-price and closed-browser notification tests before enabling the feature for real users.

### Price Intelligence trust and matching — tasks 131–145

131. Build a test corpus of retailer product URLs, short links, ASINs, variants and malformed links.
132. Add safe redirect resolution with strict timeout, redirect-count and destination-domain limits.
133. Detect product identity conflicts between URL identifiers and provider search results.
134. Normalize brand, model, size, colour, capacity and pack quantity as separate attributes.
135. Add a match-confidence rubric with explainable exact, close and unrelated outcomes.
136. Prevent similar products from appearing in exact-match price rankings.
137. Show variant differences beside each alternative rather than hiding them in a tooltip.
138. Add a product comparison test suite for same-model/different-size and same-name/different-generation cases.
139. Add provider response schema validation and contract tests for Amazon catalogue changes.
140. Add a source health monitor for retailer API errors, latency and empty-result rates.
141. Add per-market product lookup tests for all currently configured markets.
142. Add a clear unsupported-market response instead of silently falling back to another country's listing.
143. Add a price-result evidence panel showing source, checked time, seller evidence and verification status.
144. Add a comparison export that preserves currency, variant and source distinctions.
145. Add regression tests ensuring affiliate redirects, search snippets and campaign metadata never become verified prices.

### Smart Shopping and retailer onboarding — tasks 146–160

146. Define a merchant onboarding checklist requiring authorized feed access, delivery coverage and product identifiers.
147. Create a country-to-retailer availability registry with evidence and last-verified date.
148. Add a manual country override test suite covering persistence and reset behaviour.
149. Add delivery-country eligibility checks before showing international retailers.
150. Add total-cost comparison rules for item price, shipping and mandatory fees when supplied by a trusted source.
151. Add product listing pagination and stable sorting for multi-page category results.
152. Add filters that distinguish verified stock from unknown availability.
153. Add exact-product deduplication across merchant feeds while preserving separate seller offers.
154. Add seller identity and returns evidence to product-offer cards where the source supplies it.
155. Add a category-specific fashion variant model for size, colour, fit and gender-neutral product attributes where applicable.
156. Add a catalogue freshness policy and remove expired offers from current-price rankings.
157. Add graceful empty-category and unavailable-country states without fabricated products.
158. Add a merchant feed QA dashboard for missing identifiers, currency errors and stale records.
159. Add mobile performance tests for large product listings and image loading.
160. Complete a user journey test from category discovery through exact comparison to retailer handoff.

### Cuelinks, affiliate and revenue controls — tasks 161–170

161. Re-audit current Cuelinks V3 scopes and publisher/channel status before relying on any endpoint.
162. Build a scheduled campaign eligibility snapshot with timestamp and provider status evidence.
163. Keep CPC campaigns, affiliate commissions and EPC metrics in separate data models and labels.
164. Add currency-aware CPC ranking tests including missing and mixed-currency records.
165. Add a merchant allowlist sourced only from current approved publisher status.
166. Add affiliate-link conversion tests for every merchant before enabling its buy button.
167. Add redirect safety checks to block unexpected domains and loops.
168. Add click-to-transaction reconciliation with provider reporting windows and timezone notes.
169. Add a revenue dashboard separating clicks, confirmed transactions, commission and pending attribution.
170. Audit all sponsored placements and disclosures on mobile and desktop, with no forced redirects or unapproved merchants.

### AdSense and site quality — tasks 171–180

171. Complete a live custom-domain content and functionality audit before requesting another AdSense review.
172. Review every indexed page for unique user value, working controls and accurate limitations.
173. Remove, consolidate or noindex thin and duplicate pages where they add no distinct value.
174. Verify live canonical, robots, sitemap and HTTP status for every important route.
175. Verify About, Contact, Privacy, Terms, FAQ and affiliate disclosures on the live domain.
176. Test consent, ad placement and tool usability at common Android viewport sizes.
177. Check ad density and layout shift so ads do not cover navigation, controls or results.
178. Verify ads.txt and publisher identity only against the actual AdSense account instructions.
179. Record the outcome of a live AdSense policy preflight and fix evidence-backed issues only.
180. Request AdSense review only after all live checks pass and record the review result without assuming approval.

### SEO, analytics and growth — tasks 181–190

181. Verify Google Search Console ownership and current sitemap processing status.
182. Verify Bing Webmaster Tools ownership and current sitemap processing status.
183. Audit index coverage, crawl errors and canonical-selected URLs from live search-console data.
184. Add event definitions for product searches, exact matches, watchlist adds and retailer clicks with privacy safeguards.
185. Establish a baseline for organic visits, engaged sessions and key tool completions.
186. Add conversion funnels for Price Intelligence and Smart Shopping without collecting sensitive inputs.
187. Improve internal links from relevant tools to genuinely useful shopping guides and vice versa.
188. Publish only evidence-based buying guides with original comparisons and clear update dates.
189. Test page titles and descriptions against actual search intent and avoid doorway-page patterns.
190. Review traffic and conversion quality by country before expanding retailer or content coverage.

### Platform reliability and Cricket Auction — tasks 191–200

191. Add automated smoke tests for the homepage, search, Price Tracker and primary Smart Shop routes.
192. Add production-domain checks for HTTPS, redirects, canonical host and critical route availability.
193. Add API security tests for authentication, input validation, rate limits and secret exposure.
194. Add monitoring for failed server functions and provider timeouts with privacy-safe logs.
195. Add rollback and deployment verification steps to the release checklist.
196. Run Android and desktop accessibility checks on core user journeys.
197. Measure Core Web Vitals on live high-traffic pages and fix the largest verified regressions.
198. Audit Cricket Auction public/private room permissions, host controls and chat defaults.
199. Run end-to-end Cricket Auction tests for player selection, bidding, pass flow, result generation and room isolation.
200. Verify master player directory and separate format catalogues without restoring the retired post-2010 individual eligibility rule.

## Release and watchlist security audit — 19 December 2026

- Commit `3dde34007ea5c1177c924f0d9cd06be4f5950ab7` adds eight static security assertions for the private cross-device watchlist SQL: RLS enabled, per-user SELECT/INSERT/UPDATE/DELETE policies, anonymous access revoked, maximum product count, and payload-size bound.
- Independent inspection matched all eight assertions against `database/aqvero-price-watchlist.sql`.
- Validation workflow `50488649967`: success, including JavaScript, inline HTML scripts, JSON/XML/SQL checks, the expanded security audit and Python sync checks.
- Cloudflare Pages deployment workflow `50488649766`: success for the same commit.
- This is not production behaviour verification. The Supabase watchlist SQL remains unapplied; authentication, two-account RLS isolation and cross-device sync remain unverified. No scheduled price worker or closed-page alert delivery is active.
- The earlier validation/deployment attempts for `f470243a8a17dfc55a747d2be8deda7a3b867fb5` are superseded; final release commit is `3dde34007ea5c1177c924f0d9cd06be4f5950ab7`.
