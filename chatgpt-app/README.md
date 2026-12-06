# AQVERO ChatGPT app — tools edition

This directory is an isolated integration workspace. It is not imported by the public website and must not affect the existing Cloudflare Pages build.

## Product scope

Free, no AQVERO account required. First release: deterministic percentage, GST/VAT, discount, EMI, compound-interest and unit-conversion tools. Age calculation and currency conversion follow after their date-handling and live-rate-provider decisions are validated.

## Architecture

- ChatGPT app UI: OpenAI Apps SDK.
- Tool protocol: a small native Fetch-based MCP Streamable HTTP handler for Cloudflare Workers (stateless JSON-RPC; no Node HTTP adapter).
- Hosting target: a separate Cloudflare Worker/service, not the main Pages Functions bundle.
- Calculation core: `src/calculations.js`, pure JavaScript with no network or storage access.
- MCP endpoint: `src/worker.js`, handles `initialize`, `notifications/initialized`, `ping`, `tools/list`, and `tools/call` over JSON-RPC.
- No database or user account in v1.

## Safety and correctness

- Validate every numeric input and reject non-finite values.
- Return structured values and clearly identify assumptions.
- EMI uses a reducing-balance monthly rate; lender fees, taxes and lender-specific rounding are excluded.
- GST tool performs arithmetic only; it does not determine applicable tax rates or give tax advice.
- Compound interest is a single lump sum; no recurring deposits, tax or fees.
- Unit conversions use explicit SI/standard conversion factors.
- Never fabricate live exchange rates. Currency conversion must include provider, quote timestamp and cache status.
- Never collect room codes, passwords, financial account credentials or other unnecessary personal data.

## Deployment separation

Do not add a route to the main website, modify its redirects, or deploy this service to production until:
1. the MCP server passes protocol and schema tests;
2. the Cloudflare Worker is deployed to a separate service and tested;
3. ChatGPT app connection works in a development environment;
4. OpenAI's current app submission and review requirements are checked.

## Local calculation core

The pure functions are in `src/calculations.js`. The native Worker handler in `src/worker.js` exposes them over MCP. Protocol and calculation tests run with Node's built-in test runner. Wrangler is the only runtime deployment dependency.

## Next implementation steps

1. Add automated tests for all calculation functions and edge cases.
2. Confirm current Apps SDK / MCP transport requirements from official OpenAI documentation.
3. Implement the MCP server adapter and its `/mcp` endpoint as a separate Cloudflare Worker.
4. Add a compact result component only where it improves the experience.
5. Test, then prepare an app submission package. Publication is subject to OpenAI review and availability.


## MCP Worker deployment (manual only)

The Worker is intentionally deployed as a separate Cloudflare service named `aqvero-chatgpt-tools`; it does not use the AQVERO Pages project or the `aqvero.in` hostname.

A repository maintainer must add these GitHub Actions repository secrets before deployment:
- `CLOUDFLARE_API_TOKEN`: a scoped Cloudflare API token with permission to edit Workers Scripts for the target account.
- `CLOUDFLARE_ACCOUNT_ID`: the target Cloudflare account ID.

Then run **Actions → Deploy AQVERO ChatGPT MCP Worker → Run workflow** on this feature branch. The workflow installs dependencies, runs tests, and only then deploys. It is manual-only; pushes and pull requests never deploy.

After successful deployment, Wrangler prints the Worker URL. Verify:
- `https://<worker-host>/health` returns the AQVERO service health JSON.
- Configure the ChatGPT app's remote MCP server URL as `https://<worker-host>/mcp`.

Do not use `aqvero.in` as the Worker route unless a separate reviewed routing change is intentionally planned. Do not commit Cloudflare tokens or other secrets to the repository.

## ChatGPT connection status

The MCP endpoint is the tool backend. A ChatGPT app connection and public directory listing are separate steps that require the deployed HTTPS endpoint and OpenAI's current app setup/review flow. This repository does not claim that AQVERO is already connected to ChatGPT or approved for public listing.
