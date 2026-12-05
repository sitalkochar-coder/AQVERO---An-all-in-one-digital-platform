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
- Build command: leave blank
- Build output directory: `/`

Cloudflare Pages serves the static files directly. Each tool is independently addressable by its folder route while remaining part of the parent AQVERO site.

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
