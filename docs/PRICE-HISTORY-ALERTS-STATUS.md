# AQVERO Price History & Alerts — implementation status

## Current implementation
- The tracker page is `/tools/price-tracker/`.
- Existing browser watchlists remain under the local-storage key `aqvero_price_tracker_v1`; the implementation preserves and normalizes existing records.
- Users can search the connected Amazon Creators API catalogue from the tracker, select a result, and prefill the watchlist.
- An Amazon price is imported only when the API response contains a finite, positive price marked as supplied by the provider.
- Amazon-backed watch entries retain the ASIN and marketplace. Refresh searches the saved product and accepts a result only when the exact ASIN is returned; it never substitutes a different result.
- Product history records observation date, source and source-check timestamp. Manual observations are explicitly labelled.
- Duplicate Amazon ASIN + marketplace selections merge into the existing watch entry rather than creating duplicate product cards.
- CSV export includes source and check timestamp and neutralizes spreadsheet formula-leading values.
- JSON backup and restore are available alongside CSV export. Backups are versioned, size-limited, validated before import, and can be explicitly merged or replace the current device watchlist. Restore never uploads the file to AQVERO.
- Amazon catalogue thumbnails are restricted to HTTPS Amazon media hostnames. API prices must be positive and match the configured marketplace currency before being marked verified.
- Smart Shop Price Intelligence and category pages remember a manually selected shopping market on the current device; automatic geo detection is used only when no saved/manual choice exists.
- The tracker uses the visitor's local calendar date for observations.

## Important limitations
- Watchlists are always stored locally on the current device. An optional authenticated Supabase sync client is now implemented in the tracker; it becomes active only after the owner runs `database/aqvero-price-watchlist.sql` in the configured Supabase project and the user signs in. Until that schema is installed, the local watchlist remains the source of truth and cloud-sync errors do not erase local data.
- Cloud sync stores one private JSON watchlist per authenticated user, is protected by row-level security (`auth.uid() = user_id`), and enforces a maximum of 500 products and a 1 MB payload. The browser never receives or uses a service-role key.
- The cloud-sync migration is committed as `database/aqvero-price-watchlist.sql`; it is not automatically applied by a static Cloudflare Pages deployment. The SQL must be run in Supabase before cross-device sync can be considered active.
- Amazon refresh is user-triggered while the page is open. Both catalogue search and saved-product refresh use a 15-second request timeout and return through the visible error path if the provider stalls. This has passed the repository validation workflow and is included in the successful Pages deployment for commit `7b152c839c3e6ec4b7188f859b0bbe695300ecc2`. There is no scheduled server-side retailer check.
- Browser target notifications are triggered by an observation or refresh while the page is open. There are no background checks or notifications after the browser is closed.
- Other retailers are not live product feeds unless a trusted catalogue integration is implemented and verified. Search links and affiliate campaign listings must not be represented as verified product prices.
- Amazon API access can be denied or rate-limited by Amazon. A successful search endpoint deployment does not guarantee the publisher account is eligible for every marketplace or that the API returns prices for every item.
- Before retaining or using Amazon-provided product content for long-term historical charts or automated monitoring, verify the current Amazon Associates / Creators API licensing, refresh, attribution and retention requirements.

## Next engineering milestones
1. Establish a supported account-backed watchlist store with explicit user authentication and ownership checks.
2. Implement a scheduled worker using a persistent database queue and idempotent per-ASIN/market checks.
3. Add retry/backoff, provider rate limits, stale-data detection, source timestamps, and alert deduplication.
4. Add notification delivery that works when the page is closed, with opt-in and unsubscribe controls.
5. Add additional retailer integrations only where live product catalogue access is authorized and verified.
6. Test price-history retention against each retailer's API terms before enabling automated long-term observations.

## Verification
- Repository-wide JavaScript and inline HTML validation runs in the `AQVERO site code validation` GitHub Actions workflow.
- Cloudflare Pages deployment runs separately. A successful workflow confirms deployment to the Pages project, not an independent custom-domain browser test.


## 19 December 2026 verification update
- Latest main commit: `7b152c839c3e6ec4b7188f859b0bbe695300ecc2`.
- Code validation run `50449683466`: success.
- Cloudflare Pages deployment run `50449683437`: success.
- The deployment includes the 15-second Amazon catalogue lookup and saved-product refresh timeout. A separate live custom-domain/browser test has not been performed.
- The retired post-2010 eligibility migration is unrelated to Price Tracker and must not be applied. Supabase cloud sync remains inactive until its schema is installed; local watchlists continue to work.


## Additional local-first sync hardening — 19 December 2026
- Cloud watchlist records are now normalized and validated before merging into the local watchlist: invalid product names/targets and invalid price observations/dates are discarded; strings, currency, URLs, IDs, and history size are bounded. This prevents malformed cloud payloads from being copied directly into the rendered watchlist.
- Tracker introduction and disclaimer now accurately describe local-first storage and optional private account sync after sign-in and database setup. They no longer claim account sync is categorically unavailable.
- Commits: `b8cb80b04933b62fb7395afd9140636ec52fd8c8` (cloud record validation), `8da50f5e72d328d78f72cb7ec292ef2b389fae57` (copy clarification).
- Latest code validation run `50471193063` and Cloudflare Pages deployment run `50471193080` both completed successfully for main HEAD `1a4bb1a4122c3bcc2c65188e75d788d0381dc6d6`. Custom-domain browser verification on `aqvero.in` remains pending.


## Currency-safe watchlist sorting — 19 December 2026

- Commit `e47d05b78b510abd7353bb3a4709684666ade427` groups price-sorted watchlist entries by currency before comparing numeric amounts. This prevents invalid cross-currency rankings. The UI explains that separate currency groups are not comparable.
- Validation and Pages deployment are pending; custom-domain behaviour remains unverified.


## Watchlist reliability follow-up — 19 December 2026

- `e47d05b78b510abd7353bb3a4709684666ade427` — latest-price sorting now groups records by currency before comparing amounts. Validation run `50475154279` and Cloudflare Pages deployment run `50475154323` succeeded.
- `53e1c4d6bd79a38423502a0bed6c59da368f697e` — rejects whitespace-only product names and seller/store fields. Validation run `50478636379` and Pages deployment run `50478636415` succeeded.
- `a188da3f48508b614620bd3ec3f480e7499a31be` — preserves a valid target-alert deduplication key when merging cloud watchlist records or restoring a backup. Validation run `50478846564` and Pages deployment run `50478846570` succeeded.
- `25da40c527628a10c26730722de3b089caf091fb` — normalizes and validates records loaded from local browser storage before using them. Validation run `50481248578` and Pages deployment run `50481248522` succeeded.
- These workflow results confirm repository checks and Cloudflare Pages project deployments. A separate browser test on `https://aqvero.in/tools/price-tracker/` is still outstanding; do not mark the custom-domain experience verified.
- No background retailer polling or closed-browser notification delivery has been implemented. Cross-device sync remains conditional on database schema installation and user sign-in.
