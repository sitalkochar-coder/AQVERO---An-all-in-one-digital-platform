# AQVERO deployment guide

## Architecture

AQVERO is one parent website with all tools hosted as individual routes in the same repository and main Cloudflare Pages project.

- Main site: repository root (`/`)
- Tool pages: `/tools/<tool-name>/index.html`
- Example: `/tools/qr-generator/`

Do not create a separate Cloudflare Pages project or domain for each tool. Keep the main site and its tools together so the homepage directory, navigation, and shared styles remain consistent.

## Cloudflare Pages

Connect the GitHub repository `sitalkochar-coder/AQVERO---An-all-in-one-digital-platform` to one Cloudflare Pages project:

- Production branch: `main`
- Framework preset: None
- Build command: `tools/before-you-share` (the currently recorded production build command; do not replace it with a blank command without checking the live Pages project settings)
- Build output directory: `/`
- Production branch: `main`
- GitHub Actions validation and Pages deployment workflows must both pass for the same commit.

Cloudflare Pages serves the static files and the repository's Pages Functions under `/functions`. Each tool is independently addressable by its folder route while remaining part of the parent AQVERO site. API routes under `/api/` are handled by Pages Functions, not by the static-file build.

The existing standalone BeforeYouShare project may remain active as a legacy deployment, but new tools should be added to the parent site and should not require separate projects.

## Branding and URLs

- AQVERO is the public brand. Do not expose a personal name in page copy, titles, or tool branding.
- The Cloudflare account's `workers.dev` subdomain is separate from the site's public brand and cannot be renamed by editing repository files.
- Primary public domain: `https://aqvero.in/`.
- Alternate hostname: `https://www.aqvero.in/`; configure it on the same Pages project and redirect it to the primary hostname once both are verified.
- Canonical URLs, sitemap and robots.txt should use `https://aqvero.in/`; do not publish `pages.dev` URLs as canonical addresses.
- Tool routes remain under the same parent domain.

## Deployment checks

After a commit, check the Cloudflare Pages deployment status. Test the homepage, every new tool route, mobile layout, and navigation back to AQVERO. A successful GitHub commit alone does not confirm that Cloudflare has deployed the change.


## Price automation boundary

The Price Tracker's current Pages deployment does **not** include an active scheduled price-refresh worker.

- The private Supabase queue SQL is a separate database prerequisite and has not been applied.
- A separate Cloudflare Worker with Cron Triggers is the proposed scheduler; it is not part of this Pages deployment and must not be described as active.
- Do not enable scheduled Amazon price collection until current Amazon terms, caching/retention permissions, publisher eligibility and permitted refresh cadence have been verified.
- Before activating a worker, provision its own server-side secrets, private database access, bounded provider-specific rate limits, retry/dead-letter handling and idempotent observation writes.
- Pages workflow success confirms the deployment action completed. It does not prove custom-domain behaviour, provider credentials, Supabase setup or scheduled automation.

## Release verification

For every release, record separately:
1. Commit SHA and code-validation result.
2. Cloudflare Pages deployment result for that exact SHA.
3. Live custom-domain smoke test for the changed route and relevant API.
4. External prerequisites (provider credentials, approvals, database migrations and worker configuration), with unavailable items explicitly marked pending.
