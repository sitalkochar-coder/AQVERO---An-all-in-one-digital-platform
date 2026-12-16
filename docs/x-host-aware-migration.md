# AQVERO X host-aware migration

## Current safe foundation
- The main Cloudflare Pages project remains the single codebase target.
- `functions/_middleware.js` identifies only the exact hostname `x.aqvero.in` as the X experience.
- The response receives `X-AQVERO-EXPERIENCE: x` and the HTML root receives `data-aqvero-experience="x"` on that host only.
- `aqvero.in` and `www.aqvero.in` remain on the main profile.
- The legacy `aqvero-x.pages.dev` hostname is deliberately not treated as the new X production host.

## Advertising safety
The profile marker does not increase advertising density. The legacy X middleware contains hard-coded third-party ad placements that have not been verified as approved campaigns. Do not migrate those placements. Keep the current main-site ad policy until an approved-campaign feed and country/device eligibility checks are available.

## Release gates
1. Add tests for exact hostname matching.
2. Run repository validation and inspect the resulting diff.
3. Confirm main/www behaviour is unchanged in preview.
4. Confirm x-host marker in a controlled preview with the X hostname mapped.
5. Only then request the Cloudflare custom-domain mapping for `x.aqvero.in`.
6. Verify all three production hostnames after deployment.
