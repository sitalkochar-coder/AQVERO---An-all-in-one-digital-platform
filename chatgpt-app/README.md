# AQVERO ChatGPT app — tools edition

This directory is an isolated integration workspace. It is not imported by the public website and must not affect the existing Cloudflare Pages build.

## Product scope

Free, no AQVERO account required. First release: deterministic percentage, GST/VAT, discount, EMI, compound-interest and unit-conversion tools. Age calculation and currency conversion follow after their date-handling and live-rate-provider decisions are validated.

## Architecture

- ChatGPT app UI: OpenAI Apps SDK.
- Tool protocol: Model Context Protocol (MCP), using the currently supported Streamable HTTP transport.
- Hosting target: a separate Cloudflare Worker/service, not the main Pages Functions bundle.
- Calculation core: `src/calculations.js`, pure JavaScript with no network or storage access.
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

The pure functions are in `src/calculations.js`. They can be imported by a future MCP adapter and tested independently. No external dependency is needed for this calculation module.

## Next implementation steps

1. Add automated tests for all calculation functions and edge cases.
2. Confirm current Apps SDK / MCP transport requirements from official OpenAI documentation.
3. Implement the MCP server adapter and its `/mcp` endpoint as a separate Cloudflare Worker.
4. Add a compact result component only where it improves the experience.
5. Test, then prepare an app submission package. Publication is subject to OpenAI review and availability.
