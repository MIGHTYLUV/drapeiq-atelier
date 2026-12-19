"""
Records a clean ~65-second 1280x720 WebM demo video of DrapeIQ Atelier
running live against Clothsy AI on http://localhost:3000.

Outputs to: E:\\hackathon\\HackTheFashion\\demo-video\\
Note: Spends at most 2 Clothsy AI credits (1 denim jacket + 1 blazer).
"""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT_DIR = Path(r"E:\hackathon\HackTheFashion\demo-video")
OUT_DIR.mkdir(parents=True, exist_ok=True)
APP_URL = "http://localhost:3000"


def pause(page, ms: int):
    page.wait_for_timeout(ms)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, channel="chrome")
        context = browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir=str(OUT_DIR),
            record_video_size={"width": 1280, "height": 720},
        )
        page = context.new_page()

        # 1. Initial load & LIVE sync
        page.goto(APP_URL, wait_until="networkidle")
        page.wait_for_selector("text=LIVE · Clothsy AI", timeout=15000)
        pause(page, 2500)

        # Save clean Hero Screenshot
        page.screenshot(path=str(OUT_DIR / "01-studio-hero.png"))

        # 2. Load synthetic consent-safe Sample Model -> Pre-Flight Photo Gate 100/100
        page.get_by_role("button", name="Sample Model").click()
        page.wait_for_selector("text=Pre-Flight Photo Gate", timeout=10000)
        pause(page, 2200)

        # Check 18+ Consent
        page.locator("input[type='checkbox']").first.check()
        pause(page, 1200)

        page.screenshot(path=str(OUT_DIR / "02-photo-gate-consent.png"))

        # 3. Demo category filter pills briefly
        page.get_by_role("button", name="outerwear", exact=True).click()
        pause(page, 800)
        page.get_by_role("button", name="ethnic", exact=True).click()
        pause(page, 800)
        page.get_by_role("button", name="all", exact=True).click()
        pause(page, 800)

        # 4. Run Live Try-On #1: Cropped Selvedge Denim Jacket (1 credit)
        page.get_by_role("button", name="Cropped Selvedge Denim Jacket").first.click()
        pause(page, 600)
        page.get_by_role("button", name="Run Virtual Try-On (Clothsy AI)").click()
        page.wait_for_selector("text=AI-generated try-on · Clothsy AI", timeout=90000)
        pause(page, 1800)

        # Smoothly drag the Before/After Curtain slider
        slider = page.locator("input.compare-range")
        for val in (52, 22, 78, 35, 55):
            slider.fill(str(val))
            slider.dispatch_event("input")
            pause(page, 450)

        page.screenshot(path=str(OUT_DIR / "03-live-tryon-curtain.png"))

        # 5. Re-run exact same look -> SHA-256 Cache Hit (0 credits, ~1 ms)
        page.get_by_role("button", name="Run Virtual Try-On (Clothsy AI)").click()
        page.wait_for_selector("text=Cache hit · 0 credits", timeout=15000)
        pause(page, 2400)

        # 6. Select size M & Add to Bag, open Atelier Bag drawer
        page.get_by_role("button", name="M", exact=True).click()
        pause(page, 400)
        page.get_by_role("button", name="Add M to Bag").click()
        pause(page, 1000)
        page.get_by_role("button", name="Bag: 1").click()
        pause(page, 2200)
        page.get_by_role("button", name="Close bag").click()
        pause(page, 800)

        # 7. Run Live Try-On #2: Single-Breasted Tailored Blazer (reuses cached personImageId, 1 credit)
        page.get_by_role("button", name="Single-Breasted Tailored Blazer").first.click()
        pause(page, 600)
        page.get_by_role("button", name="Run Virtual Try-On (Clothsy AI)").click()
        page.wait_for_selector("text=Saved Lookbook (2)", timeout=90000)
        pause(page, 2200)

        # Scroll down briefly to show Saved Lookbook (2), then open Compare Top 2 modal
        page.evaluate("window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })")
        pause(page, 1600)
        page.get_by_role("button", name="Compare Top 2").click()
        pause(page, 3000)
        page.screenshot(path=str(OUT_DIR / "04-compare-top-2.png"))

        page.get_by_role("button", name="Close comparison").click()
        pause(page, 1000)

        video_path = page.video.path()
        context.close()
        browser.close()

        # Rename recorded webm to a clean filename
        target_webm = OUT_DIR / "drapeiq-atelier-demo.webm"
        if target_webm.exists():
            target_webm.unlink()
        os.rename(video_path, target_webm)
        print(f"VIDEO_SAVED={target_webm}")
        print(f"SIZE_MB={target_webm.stat().st_size / (1024 * 1024):.2f}")


if __name__ == "__main__":
    main()
