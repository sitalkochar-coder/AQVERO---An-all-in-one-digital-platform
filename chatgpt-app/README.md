# AQVERO ChatGPT app — tools edition

This directory is an isolated integration workspace. It is not imported by the public website and must not affect the existing Cloudflare Pages build.

## Product scope

Free, no AQVERO account required. The first release exposes deterministic percentage, GST/VAT, discount, EMI, compound-interest and unit-conversion tools. Age calculation and currency conversion are future candidates and are not currently exposed.

## Architecture

- ChatGPT app UI: OpenAI Apps SDK (separate integration step).
- Tool protocol: native Fetch-based MCP Streamable HTTP handler for Cloudflare Workers (stateless JSON-RPC; no Node HTTP adapter).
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
- No live exchange rates are provided.
- Never collect room codes, passwords, financial account credentials or other unnecessary personal data.

## Deployment separation

The Worker is intentionally deployed as a separate Cloudflare service named `aqvero-chatgpt-tools`. It does not use the AQVERO Pages project or the `aqvero.in` hostname.

Before deployment, a repository maintainer must add these GitHub Actions repository secrets:
- `CLOUDFLARE_API_TOKEN`: a scoped Cloudflare API token with Workers Scripts edit permission for the target account.
- `CLOUDFLARE_ACCOUNT_ID`: the target Cloudflare account ID.

The deployment workflow is manual-only. It installs the package dependencies, runs the calculation and MCP protocol tests, and deploys only if the tests pass. It does not run on pushes or pull requests.

The workflow must be present on the repository's default branch to appear as a manually runnable workflow in GitHub Actions. Once available there, select the feature branch as the workflow's deployment source. The workflow's Wrangler action is explicitly configured to use `chatgpt-app` as its working directory so it finds the correct `wrangler.toml`.

After deployment, Wrangler should print the Worker URL. Verify:
- `https://<worker-host>/health` returns the AQVERO service health JSON.
- The MCP endpoint is `https://<worker-host>/mcp`.

Do not use `aqvero.in` as the Worker route unless a separate reviewed routing change is intentionally planned. Do not commit Cloudflare tokens or other secrets to the repository.

## ChatGPT connection status

The MCP endpoint is the tool backend. A ChatGPT app connection and public directory listing are separate steps that require the deployed HTTPS endpoint and OpenAI's current app setup/review flow. This repository does not claim that AQVERO is already connected to ChatGPT or approved for public listing.
