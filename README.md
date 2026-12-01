# AQVERO

**Useful tools. One place.**

AQVERO is a growing collection of practical digital tools designed to be simple, accessible, and useful.

## Current status

- Landing page: available
- BeforeYouShare v1: available — manual solid-mask redaction in the browser
- Image Toolkit v1: available — browser-based image resizing, compression and format conversion
- Income Tax Calculator v1: available — simplified 2025/2025–26 reference estimates for India, United States, Germany, Netherlands, Singapore and the United Kingdom; not for filing or payment decisions\n- Crypto Mining Profitability Calculator v1: available — estimates mining revenue, pool fees and electricity costs from user-entered assumptions; it does not perform mining
- Automatic sensitive-data detection: not yet implemented

## Project structure

- `index.html` — homepage
- `styles.css` — responsive visual design
- `script.js` — navigation interactions
- `tools/before-you-share/index.html` — local screenshot redaction tool
- `tools/image-toolkit/index.html` — local image resize/compress/convert tool\n- `tools/tax-calculator/index.html` — multi-country personal income tax estimate tool

## Run locally

Open `index.html` in a browser. No build step or package installation is required.

## Deploy

This repository supports a separate Cloudflare Pages project for the main platform and for each tool. Use the same GitHub repository and `main` branch, with the relevant tool folder as the output directory. See [DEPLOYMENT.md](DEPLOYMENT.md) for exact settings and future custom-domain guidance.

## Privacy

BeforeYouShare v1 processes the selected image in the browser. It does not upload the image to an AQVERO server. Users manually place solid masks and should inspect the exported image carefully before sharing.
