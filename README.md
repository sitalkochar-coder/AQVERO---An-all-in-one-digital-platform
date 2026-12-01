# AQVERO

**Useful tools. One place.**

AQVERO is a growing collection of practical digital tools designed to be simple, accessible, and useful.

## Architecture and standards

- One parent website; tools live at independently shareable routes under `/tools/<tool-name>/`.
- One main Cloudflare Pages project. Do not create a separate project/domain for every tool.
- Mobile-first, consistent AQVERO design.
- Free-first hosting and browser-side processing wherever practical.
- No login for simple stateless utilities. Add secure accounts only when tools need private saved records.
- Keep tools genuinely functional; label prototypes and limitations honestly.
- Build in small tested batches and maintain this inventory.

## Tool inventory

### Image & Privacy
- `tools/image-toolkit/index.html` — resize, compress and convert images in the browser.
- `tools/before-you-share/index.html` — manual screenshot redaction with solid masks; automatic sensitive-data detection is not implemented.

### PDF & Documents
- `tools/pdf-suite/index.html` — merge PDFs, extract pages, create PDFs from JPG/PNG images, and re-save with basic object-stream optimisation. Uses pdf-lib from a CDN; optimisation is not guaranteed to shrink image-heavy files.

### QR & Barcode
- `tools/qr-generator/index.html` — create QR codes and download PNGs in the browser.

### Social & Media
- `tools/instagram-downloader/index.html` — development-status page only; a reliable downloader is not implemented.

### Finance & Tax
- `tools/tax-calculator/index.html` — simplified prototype estimates; not a complete or current tax engine and not for filing/payment decisions. See `tools/tax-calculator/ENGINE-ROADMAP.md`.
- `tools/crypto-profitability/index.html` — estimates mining profitability from user-entered assumptions; it does not mine cryptocurrency.
- `tools/gst-calculator/index.html` — simple GST inclusive/exclusive estimate with editable rate; not a GST return tool.
- `tools/emi-calculator/index.html` — loan EMI, interest and repayment estimate.
- `tools/compound-interest-calculator/index.html` — compound-growth estimate without recurring contributions.

### Productivity & Text
- `tools/word-counter/index.html` — word, character, sentence, paragraph and estimated reading-time counts.
- `tools/text-case-converter/index.html` — uppercase, lowercase, title, sentence and alternating case.
- `tools/password-generator/index.html` — browser Web Crypto password generation; no password storage.

### Everyday Utilities
- `tools/age-calculator/index.html` — calendar age between two dates.
- `tools/unit-converter/index.html` — length, weight and temperature conversions.
- `tools/percentage-calculator/index.html` — percentage, proportion and percentage-change calculations.
- `tools/discount-calculator/index.html` — discounted price, savings and optional additional fee.
- `tools/tip-calculator/index.html` — tip, total bill and per-person split.

## Privacy

Tools described as browser-based process entered text/files locally and do not send that content to AQVERO servers. Some tools load third-party libraries from CDNs, which require an internet connection. Review each tool's notice and keep originals of important files.

## Run locally

Open `index.html` in a browser. No build step is required.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md). A successful GitHub commit does not itself prove that Cloudflare Pages has deployed or that every tool has been tested on a live device.
