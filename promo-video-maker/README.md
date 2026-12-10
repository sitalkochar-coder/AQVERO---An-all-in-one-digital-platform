# AQVERO promotional video production

This isolated branch renders three vertical 9:16 promotional videos:
- Finance Master
- Before You Share
- PDF Suite

## Production approach

1. `capture_screens.py` opens the real AQVERO tool pages in a mobile Chromium browser.
2. It captures genuine product screens and creates a clearly fictional sample image for the Before You Share demonstration.
3. `generate.py` builds 1080×1920 scenes around those screenshots, adds subtle camera motion and generates Indian-English male narration.
4. GitHub Actions uploads the three MP4 files as the `aqvero-promo-videos` artifact.

The workflow blocks ad-network requests and hides ad containers during capture so the product UI is shown cleanly. It does not publish or deploy anything to aqvero.in and does not modify the main website branch.

## Run

Open the repository's Actions tab, choose **Render AQVERO promo videos**, select the `aqvero-promo-videos` branch and run the workflow.

Generated videos are uploaded as a downloadable workflow artifact.
