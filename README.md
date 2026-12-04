# AQVERO

**Useful tools. One place.**

AQVERO is a growing collection of practical digital tools designed to be simple, accessible, and useful.

## Architecture and standards

- One parent website; master toolkits live at independently shareable routes under `/tools/<tool-name>/`.
- Group related functions inside a master toolkit instead of creating a separate page for every small calculator or operation.
- Keep genuinely independent or complex products separate (for example, Income Tax Calculator and BeforeYouShare).
- One main Cloudflare Pages project. Do not create a separate project/domain for every tool.
- Mobile-first, consistent AQVERO design.
- Free-first hosting and browser-side processing wherever practical.
- No login for simple stateless utilities. Add secure accounts only when tools need private saved records.
- Keep tools genuinely functional; label prototypes and limitations honestly.
- Build in small batches and maintain this inventory.

## Master toolkits

### Image & Design
- `tools/image-master/index.html` — Image Master: batch resize, compress, convert to WebP/JPG/PNG, rotate and flip. Local browser processing; ZIP batch export uses JSZip from a CDN.
- Legacy `tools/image-toolkit/index.html` route redirects to Image Master.

### PDF & Documents
- `tools/pdf-suite/index.html` — PDF Master: merge, extract selected pages, split by page ranges, rotate pages, add page numbers, add text watermarks, create A4 PDFs from JPG/PNG images, and re-save PDFs with object streams.
- Uses pdf-lib from a CDN. Re-saving is not true image compression and is not guaranteed to reduce file size. PDF-to-image conversion and OCR are not implemented yet.

### Finance & Tax
- `tools/finance-master/index.html` — Finance Calculator Master: GST, EMI, compound interest, percentage, discount, tip/bill split, SIP, SWP, FD/RD, PPF, NPS, CAGR, inflation, retirement and goal-planning calculators.
- Legacy GST, EMI, compound-interest, percentage, discount and tip calculator routes redirect to the relevant tab in Finance Master.
- `tools/tax-calculator/index.html` — separate individual income-tax prototype; estimates only, not a complete/current tax engine or for filing/payment decisions. See `tools/tax-calculator/ENGINE-ROADMAP.md`.
- `tools/crypto-profitability/index.html` — estimates mining profitability from user-entered assumptions; it does not mine cryptocurrency.

### Games

- **AQVERO Games** — Word Guess, Tic-Tac-Toe, Connect Four, Memory Match, 2048, Snake, Math Sprint, Quiz and Reaction Test. Word Guess includes six-attempt feedback and on-screen/physical keyboard input; Tic-Tac-Toe uses minimax and Connect Four uses tactical win/block logic.
- **Cricket Auction** — Solo vs computer and shared public/private rooms, tiered pricing, room-wise end-of-auction leaderboards and local history.
- The single consolidated Supabase setup is `database/cricket-auction-final.sql`; career-statistics sync is handled by `scripts/cricket_stats_sync.py`.

## Privacy & Security
- `tools/before-you-share/index.html` — manual screenshot redaction with solid masks; automatic sensitive-data detection is not implemented.

### QR & Barcode
- `tools/qr-generator/index.html` — create QR codes and download PNGs in the browser.

### Social & Media
- `tools/instagram-downloader/index.html` — development-status page only; a reliable downloader is not implemented.

### Productivity & Text
- `tools/word-counter/index.html` — word, character, sentence, paragraph and estimated reading-time counts.
- `tools/text-case-converter/index.html` — uppercase, lowercase, title, sentence and alternating case.
- `tools/password-generator/index.html` — browser Web Crypto password generation; no password storage.

### Everyday Utilities
- `tools/age-calculator/index.html` — calendar age between two dates.
- `tools/unit-converter/index.html` — length, weight and temperature conversions.

## Privacy

Tools described as browser-based process entered text/files locally and do not send that content to AQVERO servers. Some tools load third-party libraries from CDNs, which require an internet connection. Review each tool's notice and keep originals of important files.

## Run locally

Open `index.html` in a browser. No build step is required.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md). A successful GitHub commit does not itself prove that Cloudflare Pages has deployed or that every tool has been tested on a live device.

### Creative Studio
- `tools/creative-studio/index.html` — Meme Generator, Custom Sticker Maker and Logo Maker in one master toolkit. Canvas exports PNG locally; sticker outline is a halo effect and does not remove image backgrounds automatically.

### Language & Communication
- `tools/translator/index.html` — Translate text using the public MyMemory service. Submitted text is sent to the provider; free quotas and availability may change.

### Education & Calculators
- `tools/scientific-calculator/index.html` — Scientific calculator with degree/radian modes, trigonometry, logarithms, roots, powers, constants and recent history. Uses Math.js from a CDN.

### Shopping & Prices
- `tools/price-tracker/index.html` — local product watchlist, supported-store URL price extraction where available, manual price fallback, target-price tracking, history and JSON backup/restore. Extraction depends on retailer page access and is not a guaranteed live monitoring service.

### Education & Student Tools
- `tools/student-toolkit/index.html` — study planner, weekly timetable, tasks/revision tracker and exam countdown. Data is stored locally in the browser.

### Video Creation
- `tools/ai-shorts-studio/index.html` — free browser-based short-video starter: template-assisted scripts, editable scene cards, user-uploaded visuals, device speech preview and WebM export. No hosted AI model, AI-generated visuals or exported voiceover in this starter version.
