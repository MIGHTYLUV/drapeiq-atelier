# DrapeIQ — Smart Virtual Try-On & Fit Intelligence Studio

**Live Demo:** https://drapeiq-atelier.vercel.app/ · **Video:** https://youtu.be/BKunYnpj0z0 · **Repository:** https://github.com/MIGHTYLUV/drapeiq-atelier

Built for **HackTheFashion Global'26** (Track: **Try-On Commerce** with **Styling & Wardrobe** lookbook support).

DrapeIQ turns virtual try-on from a single raw API call into a credit-safe, fast, retail-ready fitting experience powered by the **Clothsy AI** try-on API.

## Why This Matters

Most virtual try-on demos fail in real shopping for three reasons:
1. Users upload blurry, dark, or oversized photos (>4 MB) and waste API credits.
2. Re-uploading the same shopper photo or re-running the same garment pair wastes latency and credits.
3. A single preview image alone does not answer *"Will I actually keep this or return it?"*

DrapeIQ solves all three:
- **Pre-Flight Photo Gate & Mirror Camera (client-side, 0 credits):** Checks resolution (`>=512px` long side), lighting exposure, Laplacian sharpness proxy, and framing aspect ratio. Re-encodes every upload through Canvas (`<=1600px`, JPEG under 4 MB) to strip EXIF/GPS metadata before calling Clothsy AI. Includes a built-in Mirror Camera modal with a 3-second timer.
- **Server-Side Clothsy AI Engine (zero key exposure):**
  - `GET /api/clothsy/account` syncs live credit balance and server telemetry.
  - `POST /api/clothsy/images` uploads images once and caches `personImageId` and preset `garmentImageId` across outfits (`maxDuration = 60`, same-origin check).
  - `POST /api/clothsy/tryons` enforces `consent: true`, resolves preset product metadata server-side (`resolveProduct`), crafts descriptive `title` hints (<=120 chars), forwards per-click `Idempotency-Key` (`requestId`), retries transient `429`/`5xx` responses with the same key, and checks an in-memory **SHA-256 cache** for instant `0-credit` repeat hits.
  - `GET /api/clothsy/tryons/[id]` handles async polling (every 2.5s), records live latency telemetry, caches successful `resultUrl` values below the 24h expiry, and surfaces auto-refund notices on failure.
- **Compare Studio, Fit Intel & Instant Bag Action:** Drag-curtain before/after slider, side-by-side mode, visible `"AI-generated try-on — the real fit may differ."` disclosure, variant size picker + **Add to Bag**, occasion/season/fit-based return-risk estimator, saved lookbook strip, and PNG Look Card export.
- **Editorial Design System:** `Instrument Serif` display headings, `Plus Jakarta Sans` UI copy, `JetBrains Mono` telemetry, warm Atelier paper palette (`#f7f4ee`) with deep forest accent (`#174034`), and `prefers-reduced-motion` support.

## Verified Live Benchmarks (Clothsy AI API)

Tested end-to-end against `https://api.clothsyai.fabricvton.com/api/v1`:
- **Pre-Flight Photo Gate:** `100/100` (`864×1152px`, balanced lighting, EXIF/GPS stripped, compressed to `0.09 MB`).
- **Live Try-On #1 (`Cropped Selvedge Denim Jacket`):** `14.7s` (async `POST /tryons` + 2.5s polling, `1` credit).
- **SHA-256 Cache Hit (same pair):** `1 ms` (`0` credits spent).
- **Live Try-On #2 (`Single-Breasted Tailored Blazer`):** `13.7s`, reusing cached `personImageId` with zero re-upload (`1` credit).
- **Real API Edge Case Handled:** `isValidClothsyId()` accepts Clothsy's signed `img_<base64url>.<sig>` token format (up to 512 chars, blocking `..` path traversal).

## Quick Start

```bash
npm install
cp .env.example .env.local
# Add your server-side Clothsy key to .env.local:
# CLOTHSY_API_KEY=clothsy_live_...
npm run dev
```

Open `http://localhost:3000`.

### Demo Mode vs Live Mode

- **Live Mode:** When `CLOTHSY_API_KEY` is set in `.env.local`, every try-on runs against `https://api.clothsyai.fabricvton.com/api/v1` with real credits, caching, and latency tracking.
- **Demo Mode:** If `CLOTHSY_API_KEY` is empty, the UI stays fully interactive with a clearly labeled **DEMO MODE** banner so reviewers can explore the quality gate, compare curtain, return-risk analyzer, and lookbook without spending credits.

## Getting Free Clothsy AI Credits

- **20 free credits immediately:** Sign in at https://app.clothsyai.fabricvton.com/login
- **100 free hackathon credits:** Submit the official HackTheFashion form linked on the Devpost overview.

## Security & Compliance Notes

- `CLOTHSY_API_KEY` is read exclusively inside Next.js server routes (`src/app/api/clothsy/**`). Never commit `.env.local`.
- Uploaded photos and results are subject to Clothsy AI's 24-hour `resultUrl` expiry and explicit adult-consent policy (`no minors`).
- Every generated output carries a visible **AI-Generated Preview · Clothsy AI** label.

## Submission Checklist (HackTheFashion Global'26)

1. Set `CLOTHSY_API_KEY` in `.env.local` and run real try-on tests with consenting adult photos + garment photos.
2. Push `E:\hackathon\HackTheFashion` to a public GitHub repo (or private shared with `hackthefashion@fabricvton.com`) — confirm `.env.local` is gitignored.
3. Deploy to Vercel (or run locally for video) and add `CLOTHSY_API_KEY` as a server environment variable.
4. Record a **1–3 minute** public YouTube video showing:
   - Pre-flight photo gate + adult consent checkbox
   - Live Clothsy AI async try-on + drag-curtain before/after slider
   - Instant SHA-256 cache hit (`0 credits`) & Fit/Return-Risk score
   - Lookbook compare + Look Card PNG export
5. Take 3–4 clean screenshots and submit on Devpost before **Dec 31, 2026 / Jan 1, 2027 3:30 AM IST**.
