# AQVERO Firewall — Balanced policy

This is a deliberately low-friction baseline. It protects the Cloudflare Pages site without country blocks, blanket bot blocks, CAPTCHA for ordinary visitors, or automatic IP bans.

## What is implemented in the repository

- Cloudflare Pages middleware rejects only the obsolete `TRACE`, `TRACK`, and `CONNECT` methods. Normal browsing and application methods remain available.
- The middleware applies browser security headers to dynamic and static responses.
- Static responses receive matching headers through `_headers`.
- No visitor IP is automatically banned and no country is denied.

## Cloudflare dashboard setup (required)

Repository changes do not create account-level Cloudflare WAF or rate-limit rules. In Cloudflare Dashboard, select **aqvero.in** and apply these settings:

1. **Security → Settings → Security Level:** use **Medium** (or the closest non-aggressive default available). Do not use I'm Under Attack Mode as the permanent setting.
2. **Security → WAF → Managed rules:** enable the Cloudflare Managed Ruleset if it is available on the plan. Keep the provider's default actions initially; review Security Events for false positives before tightening anything.
3. **Security → Events:** review events after enabling rules. If a genuine visitor is blocked, inspect the rule ID and add a narrow exception for that rule/path rather than allowing an entire country or disabling the WAF.
4. Do not enable country blocks, blanket challenges, or broad “block all bots” rules. Keep verified search-engine crawlers allowed.
5. Do not create a site-wide low-threshold rate limit. AQVERO is primarily static and uses Supabase directly from the browser; Cloudflare rate limits on `aqvero.in` do not protect requests sent directly to the Supabase project URL.

## Supabase protection (separate layer)

Because browser clients communicate directly with Supabase, Cloudflare's WAF cannot inspect or rate-limit those requests. Keep Row Level Security enabled on every user-data table, use least-privilege policies, never expose the Supabase service-role key in browser code, and apply Supabase-side/API-side limits to authentication and other sensitive operations where supported. Do not weaken RLS to resolve a firewall false positive.

## Rollout and tuning

- Start with the settings above and observe Security Events for 24–48 hours.
- Investigate repeated 401/403/404/429 responses before blocking an address; these can be normal sign-in failures, missing assets, or client retries.
- Only block an individual IP when the traffic is clearly abusive and the block is proportionate. Prefer temporary blocks and review them.
- If a specific endpoint later receives abuse, rate-limit that endpoint based on its normal traffic baseline. Use a gentle starting threshold and a short mitigation period; do not apply it to all pages.
- Re-test login, file uploads, calculators, games, Cricket Auction rooms, and mobile navigation after any rule change.

## Operational note

The code changes are committed to the GitHub `main` branch. Cloudflare Pages must finish deploying that commit before the middleware change is live. Dashboard WAF settings are a separate manual step; this document does not claim they have already been enabled.
