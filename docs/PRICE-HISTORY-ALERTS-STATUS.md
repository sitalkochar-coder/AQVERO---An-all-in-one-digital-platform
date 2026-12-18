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
- Watchlists are stored only in the current browser on the current device. They are not synced to a user account or server.
- Amazon refresh is user-triggered while the page is open. There is no scheduled server-side retailer check.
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
