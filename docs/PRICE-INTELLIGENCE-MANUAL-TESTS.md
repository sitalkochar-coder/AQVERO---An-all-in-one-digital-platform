# AQVERO Price Intelligence — manual verification plan

Date: 2026-12-18
Target: Android Chrome first, then desktop Chrome.
Production page: https://aqvero.in/deals/prices/
Latest Pages preview after the current code batch: https://c4a83a71.aqvero---an-all-in-one-digital-platform.pages.dev/deals/prices/

## Before testing
- Use the production URL only after the matching deployment is visible on the custom domain. Preview deployment is useful for pre-production checks but does not prove the custom domain is updated.
- Use a real Amazon product URL with a known ASIN and a product name that is easy to distinguish.
- Do not treat a missing Amazon price as a site defect if the Creators API account does not return a price, the market partner tag is missing, or Amazon denies access.

## Test cases

1. Product-name search
   - Enter a recognisable product name.
   - Expected: Amazon catalogue candidates appear only if the API responds successfully. No fabricated price appears.

2. Exact Amazon product URL
   - Paste a supported Amazon URL containing an ASIN (for example, a /dp/ASIN URL).
   - Expected: AQVERO identifies the ASIN, selects the matching supported marketplace and only displays the same ASIN if Amazon returns it. It must not substitute a different ASIN.

3. Exact title vs other candidates
   - Search a complete product title.
   - Expected: exact title/ASIN results are grouped separately from other search candidates. The alternatives group explicitly says they are not confirmed exact matches.

4. Variant caution
   - Compare results with different capacity, size, colour or model suffixes.
   - Expected: the page tells the visitor to confirm variant and seller. A title match is not represented as proof that all variants match.

5. Price provenance
   - Inspect a returned product card.
   - Expected: it identifies the Amazon marketplace as retailer/price source, shows seller when supplied, and states when seller/availability data was not supplied.

6. Timestamp and freshness
   - Inspect the timestamp below a result.
   - Expected: it says when AQVERO fetched the Amazon response and explicitly notes that Amazon did not supply a separate underlying price-update timestamp.

7. Currency mismatch protection
   - Confirm the selected marketplace is correct.
   - Expected: a price is displayed only when the provider currency exactly matches the configured marketplace currency. Missing or mismatched currency must not be labelled as a verified price.

8. Non-Amazon retailer URL
   - Paste a public HTTPS product URL from another retailer.
   - Expected: AQVERO keeps the original product-page link and provides retailer search links as unverified search destinations. It must not claim to have scraped the page or verified the product/price.

9. Unsupported or malformed input
   - Paste malformed text or a URL with a non-HTTPS scheme.
   - Expected: no unsafe original-page link is created; the user can still search by product name.

10. Mobile layout
   - Repeat the tests on a narrow Android screen.
   - Expected: search controls stack cleanly, cards remain readable, and no content covers the input or buttons.

## Record the result
For each test, record PASS, FAIL, or BLOCKED. For BLOCKED, include the exact visible error text (for example, API not configured, marketplace tag missing, or provider access denied). Never paste credentials or API secrets into a report.
