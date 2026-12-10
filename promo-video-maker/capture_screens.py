#!/usr/bin/env python3
"""Capture genuine AQVERO product screens for the isolated promo-video workflow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright
import time

ROOT = Path("promo-video-maker")
CAPTURES = ROOT / "captures"
CAPTURES.mkdir(parents=True, exist_ok=True)
BASE = "https://aqvero.in"

def make_demo_image(path):
    im = Image.new("RGB", (900, 560), "#edf2f8")
    d = ImageDraw.Draw(im)
    try:
        bold = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
        regular = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24)
    except OSError:
        bold = regular = ImageFont.load_default()
    d.rounded_rectangle((35, 30, 865, 530), 22, fill="white", outline="#cbd5e1", width=3)
    d.text((75, 70), "DEMO ACCOUNT  ·  FICTIONAL DATA", font=bold, fill="#0f2742")
    d.text((75, 155), "Customer: Alex Example", font=regular, fill="#26364b")
    d.text((75, 220), "Email: alex.example@example.test", font=regular, fill="#26364b")
    d.text((75, 285), "Phone: 00000 00000", font=regular, fill="#26364b")
    d.text((75, 350), "Reference: DEMO-2026-001", font=regular, fill="#26364b")
    d.text((75, 455), "SAMPLE ONLY — NO REAL PERSONAL INFORMATION", font=regular, fill="#64748b")
    im.save(path)

def hide_ads(page):
    page.add_style_tag(content="""
      .aqvero-ad-slot,.aqvero-adsense-slot,.adsbygoogle,#aqvero-adblock-notice,
      #aq-analytics-consent,#aq-analytics-settings,[aria-label="Advertisement"]{display:none!important;visibility:hidden!important}
      html,body{scroll-behavior:auto!important}
    """)
    # Dismiss the optional analytics dialog so the real product controls are visible.
    try:
        reject = page.get_by_role("button", name="Reject optional analytics")
        if reject.is_visible():
            reject.click(timeout=2500)
            page.wait_for_timeout(300)
    except Exception:
        pass

def snap(page, name, scroll=0):
    page.evaluate("(y)=>window.scrollTo(0,y)", scroll)
    page.wait_for_timeout(450)
    page.screenshot(path=str(CAPTURES / name), animations="disabled")

def main():
    demo = CAPTURES / "fictional-demo.png"
    make_demo_image(demo)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 430, "height": 932}, device_scale_factor=2,
                                      is_mobile=True, has_touch=True)
        context.route("**/*", lambda route: route.abort() if any(x in route.request.url for x in
            ["googlesyndication", "googleadservices", "doubleclick", "bauval.org", "abscloud.org"]) else route.continue_())
        page = context.new_page()

        # Finance Master: show the actual calculator, then a second calculator.
        page.goto(BASE + "/tools/finance-master/", wait_until="domcontentloaded", timeout=60000)
        hide_ads(page)
        page.wait_for_timeout(1800)
        page.locator("#gstAmount").fill("25000")
        page.locator("#gstRate").select_option("18")
        snap(page, "finance-1.png", 0)
        snap(page, "finance-2.png", 430)
        page.locator("#calculatorSelect").select_option("sip")
        page.wait_for_timeout(350)
        snap(page, "finance-3.png", 350)

        # Before You Share: load fictional data and apply a visible redaction mask.
        page.goto(BASE + "/tools/before-you-share/", wait_until="domcontentloaded", timeout=60000)
        hide_ads(page)
        page.wait_for_timeout(1200)
        page.locator("#file").set_input_files(str(demo.resolve()))
        page.wait_for_function("!document.querySelector('#canvas').hidden", timeout=15000)
        snap(page, "privacy-1.png", 0)
        canvas = page.locator("#canvas")
        box = canvas.bounding_box()
        if box:
            page.mouse.move(box["x"] + box["width"] * .16, box["y"] + box["height"] * .28)
            page.mouse.down()
            page.mouse.move(box["x"] + box["width"] * .73, box["y"] + box["height"] * .39, steps=12)
            page.mouse.up()
        snap(page, "privacy-2.png", 160)
        snap(page, "privacy-3.png", 430)

        # PDF Suite: show the real task selector and working panels.
        page.goto(BASE + "/tools/pdf-suite/", wait_until="domcontentloaded", timeout=60000)
        hide_ads(page)
        page.wait_for_timeout(1500)
        snap(page, "pdf-1.png", 0)
        page.locator("#pdfToolSelect").select_option("split")
        snap(page, "pdf-2.png", 250)
        page.locator("#pdfToolSelect").select_option("watermark")
        snap(page, "pdf-3.png", 450)

        browser.close()
    print("Captured nine genuine AQVERO product screens.")

if __name__ == "__main__":
    main()
