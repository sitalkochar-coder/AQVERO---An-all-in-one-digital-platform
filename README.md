# AQVERO

**Useful tools. One place.**

AQVERO is a growing collection of practical digital tools designed to be simple, accessible, and useful.

## Current status

- Landing page: available
- BeforeYouShare v1: available — manual solid-mask redaction in the browser
- Image Toolkit v1: available — browser-based image resizing, compression and format conversion
- Automatic sensitive-data detection: not yet implemented

## Project structure

- `index.html` — homepage
- `styles.css` — responsive visual design
- `script.js` — navigation interactions
- `tools/before-you-share/index.html` — local screenshot redaction tool
- `tools/image-toolkit/index.html` — local image resize/compress/convert tool

## Run locally

Open `index.html` in a browser. No build step or package installation is required.

## Deploy

This is a static site and can be hosted on Cloudflare Pages using the GitHub repository:
- Build command: leave blank
- Build output directory: `/` (repository root)

## Privacy

BeforeYouShare v1 processes the selected image in the browser. It does not upload the image to an AQVERO server. Users manually place solid masks and should inspect the exported image carefully before sharing.
