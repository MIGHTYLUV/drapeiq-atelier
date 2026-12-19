# Devpost Submission Copy — DrapeIQ Atelier

*(Written for HackTheFashion Global'26. Track: Try-On Commerce, with Styling & Wardrobe lookbook support.)*

- **Live Demo URL:** https://drapeiq-atelier.vercel.app/
- **Demo Video URL:** https://youtu.be/BKunYnpj0z0
- **GitHub Repository URL:** https://github.com/MIGHTYLUV/drapeiq-atelier

---

## Title
**DrapeIQ Atelier — EXIF-Safe Virtual Try-On & Return-Risk Commerce**

## Tagline (max 140 chars)
Pre-flight photo gating, server-side Clothsy AI async try-on, SHA-256 caching, and instant size/bag decisions.

## Description (Paste into Devpost)

### Problem
Online apparel returns cost retailers billions and frustrate shoppers who still have to guess how a garment will look and fit. Most virtual try-on demos stop at a single raw API call: a user uploads a blurry 8 MB phone photo, waits without feedback, sees one static image, and still has no reason to click Add to Bag.

### What DrapeIQ Atelier Does
DrapeIQ is a fitting-room studio built around the **Clothsy AI** try-on API. It solves the three real bottlenecks that break try-on in production: bad inputs, wasted latency/credits, and post-try-on decision friction.

1. **Pre-Flight Photo Gate & Mirror Camera (0 credits):** Before any upload leaves the browser, DrapeIQ checks resolution (`>=512px` on the long side), exposure, sharpness (Laplacian variance proxy), and framing ratio. It re-encodes every image through Canvas to JPEG (`<=1600px`, under 4 MB) so large phone photos upload faster and camera EXIF/GPS metadata is stripped locally. Shoppers can upload a file or snap a shot with the built-in Mirror Camera (including a 3-second timer).
2. **Server-Side Clothsy AI Engine:**
   - Keeps `CLOTHSY_API_KEY` strictly inside Next.js server routes (`maxDuration = 60`) with same-origin checks.
   - Enforces explicit 18+ consent both client-side and server-side (`403 CONSENT_REQUIRED`), alongside a clear privacy notice covering Clothsy's 35-day upload deletion window and 24-hour `resultUrl` expiry.
   - Uploads each shopper photo once via `POST /images` (0 credits) and reuses its `personImageId` across the entire wardrobe.
   - Uses `resolveProduct()` on the server for catalog garments so clients cannot spoof external URLs or garment titles, and crafts descriptive `title` strings (`<=120` chars) to guide Clothsy's garment placement.
   - Sends a per-click `Idempotency-Key` (`requestId`) to async `POST /tryons`, automatically retries transient `429`/`500`/`502`/`503` responses with the same key, and polls `GET /tryons/{id}` every 2.5 seconds.
   - Caches completed `(person, garment, title)` results with SHA-256 so repeat checks return in ~1 ms at 0 credits.
   - Tracks live credit balance (`GET /account`), average latency, cache hits, and auto-refunded failures in the top studio bar.
3. **Compare Curtain, Fit Intel & Instant Bag Action:** Every result renders inside a drag-curtain before/after slider (or side-by-side view) with a visible `"AI-generated try-on — the real fit may differ."` label and descriptive alt text. Right beneath the result, shoppers see a deterministic fit/return-risk score, size recommendation, care note, variant size picker, and **Add to Bag** button — plus a saved lookbook strip and downloadable PNG Look Card.

### Verified Live Benchmarks
- Pre-Flight Photo Gate: **100/100** (`864×1152px`, EXIF/GPS stripped locally to `0.09 MB` JPEG).
- Live Try-On #1 (`Cropped Selvedge Denim Jacket`): **14.7s** (`1` credit).
- Repeat Pair (SHA-256 server cache): **1 ms** (`0` credits).
- Live Try-On #2 (`Single-Breasted Tailored Blazer`, reusing cached `personImageId`): **13.7s** (`1` credit).
- **0 console errors**, **0 failed requests**. Real edge case caught and fixed: Clothsy's signed `img_<base64url>.<sig>` token ID validation.

### Track Fit
- **Primary Track:** Try-On Commerce (product-page try-on, size advice, instant Add to Bag, return-risk scoring).
- **Secondary Overlap:** Styling & Wardrobe (upload-once session lookbook comparing multiple garments side-by-side).

### How We Built It
- Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4.
- Custom typed server client (`src/lib/clothsy.ts`) calling `https://api.clothsyai.fabricvton.com/api/v1` directly.
- Editorial typography (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`) designed for a fitting-room studio rather than a default dashboard.
- Full Demo Mode fallback when `CLOTHSY_API_KEY` is unset so anyone can test the UI without spending credits.

### What's Next
- Persist lookbooks across sessions with encrypted short-lived storage while preserving embedded IPTC/XMP provenance metadata.
- Connect a live multi-brand catalog feed with real inventory and SKU-level garment URLs.
- Add automated A/B latency telemetry comparing image resize thresholds across mobile networks.

---

## 2:15 Demo Video Script (YouTube Public / Unlisted)

*(Show real screen recording with clear voiceover. Keep under 3:00 — judges may stop watching at 3:00.)*

- **0:00 – 0:18 | Hook & Problem:**
  "Virtual try-on usually fails before the model even runs: blurry photos over 4 MB, slow re-uploads, and no clear action after the preview renders. I built DrapeIQ Atelier on top of the Clothsy AI API to turn try-on into a fast, credit-safe fitting room."
- **0:18 – 0:48 | Pre-Flight Gate + Mirror Camera + Consent:**
  Upload a consenting adult portrait (or open Mirror Camera). Point to the **Pre-Flight Photo Gate** score, resolution check, sharpness score, and **"EXIF/GPS stripped"** badge. Check the **18+ Consent** box and explain the 35-day API deletion window.
- **0:48 – 1:25 | Live Async Clothsy AI Try-On + Engineering Depth:**
  Pick a garment (or upload a clean flat-lay photo with a descriptive title). Click **Run Virtual Try-On**. Briefly narrate what happens on the server: `POST /images` once and reuse `personImageId`, `Idempotency-Key` per click, server-side `resolveProduct`, async `POST /tryons` + 2.5s polling of `GET /tryons/{id}`, and `CLOTHSY_API_KEY` never exposed to the browser.
- **1:25 – 1:50 | Drag-Curtain Compare, Cache Hit & Instant Add to Bag:**
  Drag the before/after curtain and toggle side-by-side. Point out the visible AI-generated disclosure caption. Re-run the exact same look to show the **Cache hit · 0 credits** badge (~1 ms). Select a size, click **Add to Bag**, and export the PNG Look Card.
- **1:50 – 2:15 | Lookbook & Wrap-Up:**
  Switch to a second garment to show `personImageId` reuse (faster, no re-upload) and compare both looks in the Saved Lookbook strip with Fit Score and Return-Risk percentage. Close with repo link and live URL.

---

## Final Pre-Submit Checklist

- [ ] Get 20 free Clothsy credits at https://app.clothsyai.fabricvton.com/login
- [ ] Request 100 free hackathon credits at https://forms.gle/2vWGy3oZnfDJRQwv8
- [ ] Add `CLOTHSY_API_KEY` to `E:\hackathon\HackTheFashion\.env.local` (NEVER commit this file)
- [ ] Test 3+ real try-on runs with consenting adult photos and real JPEG/PNG garment photos
- [ ] Capture 4 screenshots: (1) Empty Atelier studio, (2) Pre-flight photo gate + Mirror Camera, (3) Drag-curtain live try-on + Add to Bag, (4) Lookbook strip with cache hit telemetry
- [ ] Push to GitHub (public with MIT `LICENSE`, or private shared with `hackthefashion@fabricvton.com`)
- [ ] Deploy to Vercel with `CLOTHSY_API_KEY` set as a server environment variable
- [ ] Upload 1–3 min video to YouTube and submit on Devpost before **Jan 1, 2027 at 3:30 AM IST**
