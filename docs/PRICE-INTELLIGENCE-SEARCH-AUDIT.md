# AQVERO Price Intelligence — search behaviour audit

Date: 2026-12-18
Scope: `/deals/prices/` and `/api/amazon/search`

## Current behaviour

### Product-name searches
- The visitor enters a product name and selects a shopping market.
- The page sends the search phrase, selected market and a maximum of 10 items to the server-side Amazon Creators API proxy.
- Returned Amazon catalogue candidates are shown with Amazon-supplied titles and images. A price is displayed only when the API response marks a positive price as verified and supplies a display value.
- Seller and availability are shown only when the provider supplies those fields.
- These are Amazon catalogue candidates, not verified cross-retailer exact matches. The interface tells visitors to confirm model, variant and seller.

### Product URL searches
- The page accepts HTTP(S) product URLs and renders a link back to the original page.
- For non-Amazon retailer URLs, the final path segment is converted into a search keyword and retailer search destinations are generated. This is a convenience only: it does not scrape the page, verify the product identity, fetch a price, or establish a match across retailers.
- For supported Amazon marketplace hosts (amazon.in, amazon.com, amazon.co.uk, amazon.ca, amazon.com.au, amazon.de, amazon.sg and amazon.ae), common ASIN paths are recognised: `/dp/`, `/gp/product/`, `/gp/aw/d/`, `/product/` and `/exec/obidos/ASIN/`. An `asin` query parameter is also recognised.
- When an exact ASIN is extracted, the page switches to that link's supported Amazon marketplace, searches for the ASIN and filters the provider response to the same ASIN. It does not substitute a different product if Amazon does not return the exact item.
- Amazon short links and unsupported marketplace hosts are not expanded or resolved by this client-side parser.

## Trust and safety boundaries
- The browser does not receive Amazon API credentials; the request goes through `/api/amazon/search`.
- The server proxy validates request origin/content type, bounds request size and keyword length, requires marketplace-specific partner tags, and restricts displayed prices to positive provider amounts in the configured currency.
- Other retailer destinations are search links, not catalogue feeds. Their prices, exact match, stock, delivery, seller and returns must be checked on the retailer.
- Cuelinks campaign offers are not product catalogue results and must not be used as price evidence.
- Amazon API access, marketplace eligibility and price availability depend on the publisher account and provider response. A deployed endpoint does not guarantee that every search returns prices.

## Gaps and next steps
1. Add authorised retailer catalogue sources one at a time; do not scrape or label search snippets as verified prices.
2. Add a retailer-specific identity parser only when product identifiers can be grounded in the source URL.
3. Keep exact matches separate from similar alternatives and explicitly disclose variant mismatches.
4. Test supported Amazon URLs and non-Amazon fallback behaviour on Android and desktop.
5. Verify the current live deployment in a browser before marking the audit and parser tasks complete.

## Verification record
- Implementation commit: `4c10da491fe2bce33fba905e3f9793448baaeb9e`.
- Validation workflow: `50334654455` — success.
- Cloudflare Pages deployment workflow: `50334655008` — success.
- Pages preview: https://bfae0910.aqvero---an-all-in-one-digital-platform.pages.dev
- Independent browser verification: pending.
