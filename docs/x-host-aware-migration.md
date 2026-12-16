# AQVERO X host-aware migration

## Current safe foundation
- The main Cloudflare Pages project remains the single codebase target.
- `functions/_middleware.js` identifies only the exact hostname `x.aqvero.in` as the X experience.
- The response receives `X-AQVERO-EXPERIENCE: x` and the HTML root receives `data-aqvero-experience="x"` on that host only.
- `aqvero.in` and `www.aqvero.in` remain on the main profile.
- The legacy `aqvero-x.pages.dev` hostname is deliberately not treated as the new X production host.

## Approved-campaign policy foundation
- Campaign delivery must fail closed: only explicit `approved: true` and `active: true` records qualify.
- A provider adapter must normalize a campaign and explicitly supply country/device allowlists, valid start/end dates, a verified HTTPS destination, provider identity, category, and verification timestamp.
- Country eligibility is exact; no neighboring-country or international fallback is inferred.
- Device classification is best-effort from browser hints/user agent; unknown devices fail closed.
- Selection order is requested category, caller-supplied related categories, then the highest-priority remaining eligible approved campaign. If none qualify, return no campaign.
- Eligibility requires a verification timestamp no older than 24 hours. Refresh becomes due after 12 hours.
- This policy helper is not a provider adapter and does not claim current campaigns meet the schema. Existing Cuelinks/Trackier diagnostics must be mapped and verified before campaign delivery is enabled.
- The Trackier campaign diagnostic now returns only response field paths, types, and an on-page count; campaign values and tracking URLs are withheld. This allows field mapping without exposing advertiser data or destination links. Cuelinks diagnostics already follow a similar schema-only approach.

## Advertising safety
The profile marker does not increase advertising density. The legacy X middleware contains hard-coded third-party ad placements that have not been verified as approved campaigns. Do not migrate those placements. Keep the current main-site ad policy until an approved-campaign feed and country/device eligibility checks are available.

## Release gates
1. Add tests for exact hostname matching and approved campaign policy.
2. Run repository validation and inspect the resulting diff.
3. Confirm main/www behaviour is unchanged in preview.
4. Confirm x-host marker in a controlled preview with the X hostname mapped.
5. Map verified provider fields to the normalized campaign schema; reject missing approval or eligibility data.
6. Only then request the Cloudflare custom-domain mapping for `x.aqvero.in`.
7. Verify all three production hostnames after deployment.
