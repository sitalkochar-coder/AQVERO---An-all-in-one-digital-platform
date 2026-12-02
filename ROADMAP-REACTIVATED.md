# AQVERO reactivated work plan
Updated: 2026-12-02

This file tracks workstreams explicitly resumed by the owner. All work remains free-first, mobile-friendly, privacy-conscious, and under the existing AQVERO parent website. A GitHub commit is not proof of a live deployment.

## Active workstreams

### 1. Business Suite — resume development
Existing route: `/tools/business-suite/`
- Continue from the existing browser-local billing and inventory starter.
- Next: correct invoice/payment-status workflow; support service/custom line items; add edit/void/credit-note-safe corrections and stock reversal; improve purchase/supplier workflow; strengthen validation and print reliability.
- Preserve global currency and configurable tax labels. Do not claim country-specific tax compliance.
- Keep free and local-first until secure cloud sync is configured.

### 2. Social Media Manager — continue from existing starter
Route: `/tools/social-media-manager/`
- QA the planner/calendar, draft storage, CSV export and responsive layout.
- Keep platform publishing clearly marked as unavailable until official APIs, permissions and secure server-side OAuth are implemented.
- Never request or store social account passwords.

### 3. SEO Toolkit — continue from existing starter
Route: `/tools/seo-toolkit/`
- QA pasted-HTML checks and metadata/snippet utilities.
- Add safe URL-based checks only through a suitable backend/proxy with SSRF protections and rate limits.
- Do not describe it as a full crawler or keyword-ranking service until those capabilities exist.

### 4. Digital Restaurant Menu Maker — continue from existing starter
Route: `/tools/restaurant-menu-maker/`
- QA menu editing, standalone HTML export, print and QR generation.
- Add accessible themes, image handling and mobile preview.
- A permanent QR destination requires a hosted public menu URL; do not imply AQVERO hosts menus until implemented.

### 5. Resume Builder — continue from existing starter
Route: `/tools/resume-builder/`
- QA responsive editor, live preview, draft restore and print-to-PDF.
- Improve ATS-safe templates, section ordering and export reliability.
- Keep resume content local by default; do not transmit personal data to analytics.

### 6. AQVERO database architecture — initiate in stages
- Supabase: primary relational database and Auth for account-based personal records and verified course catalogue.
- Cloudflare D1: consider for public app data or lightweight application state where it materially fits.
- Cloudflare R2: object/file storage; it is not a relational database.
- Neon: optional separate Postgres only when a concrete workload justifies it.
- Avoid provisioning multiple paid services prematurely. Create no credentials in source code; browser code may contain only public/publishable keys protected by RLS.
- First dependency: owner must create/configure the Supabase project and provide its project URL plus public anon/publishable key. Never request a service-role key.

### 7. Image Master standalone deployment — investigate and prepare
- Existing main-site route remains `/tools/image-master/`.
- Keep the parent AQVERO route working. A standalone deployment is an additional access point, not a replacement.
- Before creating another Pages project, verify current repository build/output and free hosting limits; avoid unnecessary duplicated projects.

### 8. Six-month cloud-data retention — safety work resumed
- SQL foundation and Account → Data & Privacy UI exist but are not active until Supabase is configured and SQL is installed.
- The SQL now retains expired records for an additional 30-day recovery/export grace period and only purges records with a queued advance notice.
- Notice queue is not proof of user visibility. Verify account UI, exports, test records and scheduled jobs in a non-production test before enabling production purge.
- Browser-local Student Toolkit data is excluded.

## Release gates for every workstream
1. Inspect current repository state before editing.
2. Implement in small, reviewable commits.
3. Run syntax/static checks and test mobile interactions where possible.
4. Verify Cloudflare deployment separately; report source-committed, deployed and browser-tested states distinctly.
5. Keep zero-budget defaults and do not activate paid services or external integrations without required owner setup.
